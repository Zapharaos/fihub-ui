import {decimalScale, formatDecimal, isDecimal, isDecimalPositive, normalizeDecimal, divideDecimals} from './decimal';

// Intl uses (narrow) no-break spaces: normalize them to compare
const NBSP = new RegExp(`[${String.fromCharCode(0xA0)}${String.fromCharCode(0x202F)}]`, 'g');
const spaces = (value: string) => value.replace(NBSP, ' ');

describe('decimal utils', () => {

  describe('normalizeDecimal', () => {
    it('should keep valid decimals as strings', () => {
      expect(normalizeDecimal('19.5')).toBe('19.5');
      expect(normalizeDecimal('0.00012345')).toBe('0.00012345');
      expect(normalizeDecimal('0')).toBe('0');
    });

    it('should accept 18 decimals without losing precision', () => {
      expect(normalizeDecimal('1.123456789012345678')).toBe('1.123456789012345678');
      expect(normalizeDecimal('123456789012345678901234.5')).toBe('123456789012345678901234.5');
    });

    it('should normalize separators, spaces and leading zeros', () => {
      expect(normalizeDecimal(' 1 234,50 ')).toBe('1234.50');
      expect(normalizeDecimal(',5')).toBe('0.5');
      expect(normalizeDecimal('007.5')).toBe('7.5');
      expect(normalizeDecimal(42)).toBe('42');
    });

    it('should reject invalid values', () => {
      for (const value of ['', 'abc', '-1', '1e5', '1.', '1.2.3', '1.1234567890123456789', null, undefined]) {
        expect(normalizeDecimal(value)).toBeNull();
      }
      expect(isDecimal('1,5')).toBe(true);
      expect(isDecimal('1,5,5')).toBe(false);
    });
  });

  it('should detect strictly positive values and scale', () => {
    expect(isDecimalPositive('0.000')).toBe(false);
    expect(isDecimalPositive('0.001')).toBe(true);
    expect(decimalScale('12')).toBe(0);
    expect(decimalScale('1.250')).toBe(3);
  });

  describe('formatDecimal', () => {
    it('should format negative computed amounts', () => {
      expect(formatDecimal('-534.99361056', 'en', 'EUR', undefined, 2)).toBe('-€534.99');
      expect(spaces(formatDecimal('-17.47', 'fr'))).toBe('-17,47');
      expect(formatDecimal('-0', 'en')).toBe('0');
    });

    it('should cap the decimals of money amounts with maxDecimals', () => {
      expect(spaces(formatDecimal('3844.83972277', 'fr', 'EUR', undefined, 2))).toBe('3 844,84 €');
      expect(formatDecimal('10', 'en', 'EUR', undefined, 2)).toBe('€10.00');
      expect(formatDecimal('1.23456', 'en', undefined, undefined, 2)).toBe('1.23');
    });

    it('should format according to the locale', () => {
      expect(formatDecimal('1234.5', 'en')).toBe('1,234.5');
      expect(spaces(formatDecimal('1234.5', 'fr'))).toBe('1 234,5');
    });

    it('should format with an ISO currency', () => {
      expect(formatDecimal('1234.5', 'en', 'EUR')).toBe('€1,234.50');
      expect(spaces(formatDecimal('1234.5', 'fr', 'EUR'))).toBe('1 234,50 €');
      expect(formatDecimal('19', 'en', 'USD')).toBe('$19.00');
    });

    it('should not lose precision', () => {
      expect(formatDecimal('0.000000000000000001', 'en')).toBe('0.000000000000000001');
      expect(formatDecimal('0.12345678', 'en', 'USD')).toBe('$0.12345678');
      expect(formatDecimal('12345678901234567.89', 'en')).toBe('12,345,678,901,234,567.89');
    });

    it('should fallback to a suffix for non ISO tickers', () => {
      expect(formatDecimal('1.5', 'en', 'USDT')).toBe('1.5 USDT');
      expect(spaces(formatDecimal('0.00012345', 'fr', 'USDC'))).toBe('0,00012345 USDC');
    });

    it('should handle empty and invalid values', () => {
      expect(formatDecimal(undefined, 'en')).toBe('');
      expect(formatDecimal('', 'en')).toBe('');
      expect(formatDecimal('abc', 'en')).toBe('abc');
    });
  });
});

describe('display scale', () => {
  it('should limit the displayed decimals to the significant digits', () => {
    const {displayScale, formatDecimal} = jest.requireActual('./decimal');
    expect(displayScale('0.8636363636363636', 8)).toBe(8);
    expect(displayScale('0.000012345678912', 8)).toBe(12);
    expect(displayScale('12345.678912', 8)).toBe(3);
    expect(displayScale('1.5', 8)).toBe(1);
    expect(displayScale('123456789.12', 8)).toBe(0);
    expect(formatDecimal('0.8636363636363636', 'en', undefined, 8)).toBe('0.86363636');
    expect(formatDecimal('0.8636363636363636', 'en')).toBe('0.8636363636363636');
  });
});

describe('divideDecimals', () => {
  it('divides decimal strings exactly, rounded half-up', () => {
    expect(divideDecimals('1000', '3')).toBe('333.33333333');
    expect(divideDecimals('500,50', '5')).toBe('100.1');
    expect(divideDecimals('2', '3', 2)).toBe('0.67');
    expect(divideDecimals('0.0003', '0.0001')).toBe('3');
  });

  it('returns null on invalid or zero divisor', () => {
    expect(divideDecimals('10', '0')).toBeNull();
    expect(divideDecimals('', '2')).toBeNull();
    expect(divideDecimals('abc', '2')).toBeNull();
  });
});
