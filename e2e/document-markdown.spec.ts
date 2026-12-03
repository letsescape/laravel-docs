import {expect, test} from '@playwright/test';
import {latestDocsVersion} from './utils/docs-version';

for (const locale of ['', '/ja']) {
  test(`serves the published localized Markdown at ${locale || '/'}`, async ({request}) => {
    const url = `${locale}/php/docs/${latestDocsVersion}/validation.md`;
    const response = await request.get(url);
    expect(response.ok()).toBe(true);
    const markdown = await response.text();
    expect(markdown).toMatch(/^# Validation/);
    expect(markdown).toContain('<!-- Create Post Form -->');
    expect(markdown).toContain(`](${locale}/php/docs/requests/`);
    expect(markdown).not.toContain('<!-- # Validation');
  });
}
