import {isAlertEnabled, isValidAlertThreshold} from './alert-settings.component';

describe('alert settings helpers', () => {
  it('treats alerts as on until turned off, and other events as always on', () => {
    expect(isAlertEnabled(undefined, 'alert_strong_move')).toBe(true);
    expect(isAlertEnabled({alert_strong_move: false}, 'alert_strong_move')).toBe(false);
    expect(isAlertEnabled({alert_strong_move: false}, 'sync_failed')).toBe(true);
  });

  it('treats recaps as off until turned on, for the preference and its event', () => {
    expect(isAlertEnabled(undefined, 'portfolio_recap_weekly')).toBe(false);
    expect(isAlertEnabled({recap_weekly: true}, 'portfolio_recap_weekly')).toBe(true);
    expect(isAlertEnabled({recap_weekly: true}, 'recap_weekly')).toBe(true);
  });

  it('accepts thresholds in ]0, 100]', () => {
    expect(isValidAlertThreshold(5)).toBe(true);
    expect(isValidAlertThreshold(0)).toBe(false);
    expect(isValidAlertThreshold(101)).toBe(false);
  });
});
