import {HELP_CHAPTERS, rewriteHelpLink} from './help-chapters';

describe('rewriteHelpLink', () => {
  it('maps chapter files to in-app routes', () => {
    expect(rewriteHelpLink('05-transactions.md')).toBe('/aide/transactions');
    expect(rewriteHelpLink('./06-imports.md#formats')).toBe('/aide/imports#formats');
  });

  it('sends excluded chapters to the summary', () => {
    expect(rewriteHelpLink('14-developpement-local.md')).toBe('/aide/sommaire');
  });

  it('leaves external and anchor links untouched', () => {
    expect(rewriteHelpLink('https://example.com/a.md')).toBe('https://example.com/a.md');
    expect(rewriteHelpLink('#section')).toBe('#section');
  });

  it('does not expose the local development chapter', () => {
    expect(HELP_CHAPTERS.some(c => c.file.includes('developpement'))).toBe(false);
  });
});
