import {AVATAR_COLORS, avatarColor, initials, isLogoUrl} from './avatar';

describe('avatar utils', () => {
  it('should compute initials', () => {
    expect(initials('Apple Inc.')).toBe('AI');
    expect(initials('BTC')).toBe('BT');
    expect(initials('  trade republic ')).toBe('TR');
    expect(initials('x')).toBe('X');
    expect(initials('')).toBe('?');
    expect(initials(undefined)).toBe('?');
    expect(initials('S&P 500')).toBe('S5');
  });

  it('should pick a deterministic color from the palette', () => {
    expect(avatarColor('Apple')).toBe(avatarColor('apple '));
    expect(AVATAR_COLORS).toContain(avatarColor('Bitcoin'));
    expect(AVATAR_COLORS).toContain(avatarColor(undefined));
  });

  it('should accept https logo urls only', () => {
    expect(isLogoUrl('https://example.com/logo.png')).toBe(true);
    expect(isLogoUrl('http://example.com/logo.png')).toBe(false);
    expect(isLogoUrl('')).toBe(false);
    expect(isLogoUrl(null)).toBe(false);
  });
});
