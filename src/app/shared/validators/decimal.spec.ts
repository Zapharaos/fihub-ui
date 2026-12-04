import {AbstractControl} from '@angular/forms';
import {currencyValidator, decimalValidator, isinValidator} from './decimal';
import {normalizeCurrency} from '@shared/utils/currency';
import {isValidIsin} from '@shared/utils/isin';

const ctrl = (value: unknown) => ({value} as AbstractControl);

describe('decimal validators', () => {
  it('decimalValidator should validate decimal strings', () => {
    const validator = decimalValidator();
    expect(validator(ctrl(''))).toBeNull();
    expect(validator(ctrl('0'))).toBeNull();
    expect(validator(ctrl('0,000000000000000001'))).toBeNull();
    expect(validator(ctrl('1e3'))).toEqual({decimal: true});
    expect(validator(ctrl('-2'))).toEqual({decimal: true});
  });

  it('decimalValidator should reject zero when strictly positive', () => {
    const validator = decimalValidator(true);
    expect(validator(ctrl('0.00'))).toEqual({positive: true});
    expect(validator(ctrl('0.01'))).toBeNull();
  });

  it('currencyValidator should validate codes', () => {
    const validator = currencyValidator();
    expect(validator(ctrl('EUR'))).toBeNull();
    expect(validator(ctrl('usdt'))).toBeNull();
    expect(validator(ctrl(null))).toBeNull();
    expect(validator(ctrl('E'))).toEqual({currency: true});
    expect(validator(ctrl('EU-R'))).toEqual({currency: true});
    expect(normalizeCurrency(' btc ')).toBe('BTC');
    expect(normalizeCurrency(12)).toBeNull();
  });

  it('isinValidator should validate ISIN check digits', () => {
    const validator = isinValidator();
    expect(validator(ctrl(''))).toBeNull();
    expect(validator(ctrl('US0378331005'))).toBeNull();
    expect(validator(ctrl('fr0000120271'))).toBeNull();
    expect(validator(ctrl('US0378331006'))).toEqual({isin: true});
    expect(validator(ctrl('US037833100'))).toEqual({isin: true});
    expect(isValidIsin('IE00B4L5Y983')).toBe(true);
    expect(isValidIsin(undefined)).toBe(false);
  });
});
