import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  computeContributionAnalytics,
  isValidGitHubUsername,
  parseGitHubContributionsHtml,
  sanitizeAvatarUrl,
} from './src/utils/contributions.ts';
import type { ContributionsResponse, GitHubUserProfile } from './src/types/github.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Bounded short-lived in-memory cache (45s TTL) so live widgets stay responsive without hitting GitHub rate limits
interface CacheEntry {
  data: ContributionsResponse;
  expiresAt: number;
}
const CACHE_TTL_MS = 45_000;
const MAX_CACHE_SIZE = 100;
const responseCache = new Map<string, CacheEntry>();

function setCachedResponse(key: string, data: ContributionsResponse) {
  if (responseCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, {
    data,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

async function fetchWithTimeout(
  url: string,
  headers: Record<string, string>,
  timeoutMs = 8000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      headers,
      signal: controller.signal,
      redirect: 'follow',
    });
  } finally {
    clearTimeout(timer);
  }
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/github/contributions', async (req, res) => {
    const rawUsername =
      typeof req.query.username === 'string' ? req.query.username.trim() : '';
    const forceFresh = req.query.fresh === '1';

    if (!isValidGitHubUsername(rawUsername)) {
      res.status(400).json({
        error:
          'Username GitHub tidak valid. Gunakan huruf, angka, dan tanda hubung tunggal (maksimal 39 karakter).',
      });
      return;
    }

    const cacheKey = rawUsername.toLowerCase();
    if (!forceFresh) {
      const cached = responseCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.json({ ...cached.data, cached: true });
        return;
      }
    }

    const encodedUser = encodeURIComponent(rawUsername);
    const contributionsUrl = `https://github.com/users/${encodedUser}/contributions`;
    const profileUrl = `https://api.github.com/users/${encodedUser}`;

    const apiHeaders: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'CommitPane-Desktop-Widget/1.0',
    };
    if (process.env.GITHUB_TOKEN) {
      apiHeaders.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    }

    try {
      const [contribRes, profileRes] = await Promise.all([
        fetchWithTimeout(contributionsUrl, {
          Accept: 'text/html',
          'User-Agent': 'CommitPane-Desktop-Widget/1.0',
          'X-Requested-With': 'XMLHttpRequest',
        }),
        fetchWithTimeout(profileUrl, apiHeaders).catch(() => null),
      ]);

      if (contribRes.status === 404) {
        res.status(404).json({
          error: `Akun GitHub "@${rawUsername}" tidak ditemukan.`,
        });
        return;
      }

      if (!contribRes.ok) {
        res.status(502).json({
          error: `GitHub mengembalikan status ${contribRes.status}. Silakan coba lagi sebentar lagi.`,
        });
        return;
      }

      const html = await contribRes.text();
      const parsed = parseGitHubContributionsHtml(html);

      if (parsed.days.length === 0) {
        res.status(502).json({
          error:
            'Tidak dapat membaca grafik kontribusi GitHub untuk akun ini. Pastikan profil bersifat publik.',
        });
        return;
      }

      let profile: GitHubUserProfile = {
        login: rawUsername,
        name: null,
        avatarUrl: null,
        bio: null,
        publicRepos: null,
        followers: null,
        profileUrl: `https://github.com/${encodedUser}`,
      };

      if (profileRes && profileRes.ok) {
        try {
          const json = (await profileRes.json()) as Record<string, unknown>;
          profile = {
            login:
              typeof json.login === 'string' && isValidGitHubUsername(json.login)
                ? json.login
                : rawUsername,
            name: typeof json.name === 'string' ? json.name : null,
            avatarUrl: sanitizeAvatarUrl(
              typeof json.avatar_url === 'string' ? json.avatar_url : null,
            ),
            bio: typeof json.bio === 'string' ? json.bio : null,
            publicRepos:
              typeof json.public_repos === 'number' ? json.public_repos : null,
            followers: typeof json.followers === 'number' ? json.followers : null,
            profileUrl: `https://github.com/${encodeURIComponent(
              typeof json.login === 'string' && isValidGitHubUsername(json.login)
                ? json.login
                : rawUsername,
            )}`,
          };
        } catch {
          // Keep minimal profile fallback if profile JSON fails
        }
      }

      const analytics = computeContributionAnalytics(
        parsed.days,
        parsed.totalContributions,
      );

      const payload: ContributionsResponse = {
        profile,
        totalContributions: parsed.totalContributions,
        days: parsed.days,
        analytics,
        fetchedAt: new Date().toISOString(),
        source: 'live',
      };

      setCachedResponse(cacheKey, payload);
      res.json(payload);
    } catch (err) {
      const isAbort =
        err instanceof Error &&
        (err.name === 'AbortError' || err.message.includes('abort'));
      res.status(isAbort ? 504 : 502).json({
        error: isAbort
          ? 'Permintaan ke GitHub melewati batas waktu. Periksa koneksi internet Anda.'
          : 'Tidak dapat terhubung ke GitHub saat ini.',
      });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CommitPane server running on http://localhost:${PORT}`);
  });
}

createServer();
