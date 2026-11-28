import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeContributionAnalytics,
  groupDaysIntoWeeks,
  isValidGitHubUsername,
  parseGitHubContributionsHtml,
  sanitizeAvatarUrl,
} from './contributions';
import {
  buildWidgetUrl,
  DEFAULT_WIDGET_SETTINGS,
  generateStandaloneWidgetHtml,
  parseSettingsFromUrl,
} from './widgetConfig';

test('isValidGitHubUsername enforces strict GitHub handle rules and blocks SSRF chars', () => {
  assert.equal(isValidGitHubUsername('torvalds'), true);
  assert.equal(isValidGitHubUsername('gaearon'), true);
  assert.equal(isValidGitHubUsername('a'), true);
  assert.equal(isValidGitHubUsername('user-name-123'), true);

  assert.equal(isValidGitHubUsername(''), false);
  assert.equal(isValidGitHubUsername('   '), false);
  assert.equal(isValidGitHubUsername('-leading'), false);
  assert.equal(isValidGitHubUsername('trailing-'), false);
  assert.equal(isValidGitHubUsername('double--dash'), false);
  assert.equal(isValidGitHubUsername('../etc/passwd'), false);
  assert.equal(isValidGitHubUsername('user/repo'), false);
  assert.equal(isValidGitHubUsername('user?foo=bar'), false);
  assert.equal(isValidGitHubUsername('a'.repeat(40)), false);
});

test('sanitizeAvatarUrl allows only official GitHub HTTPS image hosts', () => {
  assert.equal(
    sanitizeAvatarUrl('https://avatars.githubusercontent.com/u/1024025?v=4'),
    'https://avatars.githubusercontent.com/u/1024025?v=4',
  );
  assert.equal(sanitizeAvatarUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeAvatarUrl('http://avatars.githubusercontent.com/u/1'), null);
  assert.equal(sanitizeAvatarUrl('https://evil.example.com/pic.png'), null);
});

test('parseGitHubContributionsHtml parses modern GitHub td + tool-tip structure accurately', () => {
  const sampleHtml = `
    <h2 class="f4 text-normal mb-2">
      1,234 contributions in the last year
    </h2>
    <table>
      <tbody>
        <tr>
          <td id="contribution-day-component-0-0" data-date="2026-11-24" data-level="0" class="ContributionCalendar-day"></td>
          <tool-tip for="contribution-day-component-0-0">No contributions on November 24th.</tool-tip>
          <td data-level="1" data-date="2026-11-25" id="contribution-day-component-0-1"></td>
          <tool-tip for="contribution-day-component-0-1">1 contribution on November 25th.</tool-tip>
          <td id="contribution-day-component-0-2" data-date="2026-11-26" data-level="3"></td>
          <tool-tip for="contribution-day-component-0-2">12 contributions on November 26th.</tool-tip>
        </tr>
      </tbody>
    </table>
  `;

  const parsed = parseGitHubContributionsHtml(sampleHtml);
  assert.equal(parsed.totalContributions, 1234);
  assert.equal(parsed.days.length, 3);
  assert.deepEqual(parsed.days[0], { date: '2026-11-24', count: 0, level: 0 });
  assert.deepEqual(parsed.days[1], { date: '2026-11-25', count: 1, level: 1 });
  assert.deepEqual(parsed.days[2], { date: '2026-11-26', count: 12, level: 3 });
});

test('computeContributionAnalytics calculates streaks, best day, and totals correctly', () => {
  const days = [
    { date: '2026-11-20', count: 3, level: 1 as const },
    { date: '2026-11-21', count: 5, level: 2 as const },
    { date: '2026-11-22', count: 0, level: 0 as const },
    { date: '2026-11-23', count: 14, level: 4 as const },
    { date: '2026-11-24', count: 4, level: 2 as const },
    { date: '2026-11-25', count: 2, level: 1 as const },
    { date: '2026-11-26', count: 0, level: 0 as const }, // today 0 should preserve ongoing streak from yesterday
  ];

  const stats = computeContributionAnalytics(days);
  assert.equal(stats.totalContributions, 28);
  assert.equal(stats.longestStreak, 3);
  assert.equal(stats.currentStreak, 3);
  assert.equal(stats.bestDay?.date, '2026-11-23');
  assert.equal(stats.bestDay?.count, 14);
  assert.equal(stats.activeDays, 5);
  assert.equal(stats.dailyAverage, 4);
  assert.equal(stats.last7DaysTotal, 28);
});

test('groupDaysIntoWeeks aligns calendar days to Sunday-Saturday columns', () => {
  const days = [
    { date: '2026-11-22', count: 1, level: 1 as const }, // Sunday
    { date: '2026-11-23', count: 2, level: 1 as const }, // Monday
    { date: '2026-11-29', count: 3, level: 2 as const }, // Next Sunday
  ];
  const weeks = groupDaysIntoWeeks(days);
  assert.equal(weeks.length, 2);
  assert.equal(weeks[0].days[0]?.date, '2026-11-22');
  assert.equal(weeks[0].days[1]?.date, '2026-11-23');
  assert.equal(weeks[1].days[0]?.date, '2026-11-29');
});

test('URL widget serialization and standalone HTML generation enforce allowlists', () => {
  const url = buildWidgetUrl('https://example.com', {
    ...DEFAULT_WIDGET_SETTINGS,
    username: 'gaearon',
    palette: 'ocean',
    surface: 'light',
    size: 'expanded',
    refreshMinutes: 15,
  });

  const query = url.split('?')[1] ?? '';
  const parsed = parseSettingsFromUrl(`?${query}`);
  assert.equal(parsed.isWidgetMode, true);
  assert.equal(parsed.settings.username, 'gaearon');
  assert.equal(parsed.settings.palette, 'ocean');
  assert.equal(parsed.settings.surface, 'light');
  assert.equal(parsed.settings.size, 'expanded');
  assert.equal(parsed.settings.refreshMinutes, 15);

  const html = generateStandaloneWidgetHtml(
    { ...DEFAULT_WIDGET_SETTINGS, username: '<script>alert(1)</script>' },
    'https://example.com',
  );
  // Invalid username must be replaced by fallback, and no innerHTML used
  assert.equal(html.includes('<script>alert(1)</script>'), false);
  assert.equal(html.includes('innerHTML'), false);
  assert.equal(html.includes('torvalds'), true);
});
