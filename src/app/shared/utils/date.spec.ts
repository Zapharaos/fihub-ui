import {formatChartDate, formatUtcDate, fromIsoDay, guessGranularity, spansYears, toIsoDay, toUtcEndOfDayIso, toUtcMidnightIso, utcIsoToLocalDate} from './date';

describe('date utils', () => {

  describe('toUtcMidnightIso', () => {
    it('should send midnight UTC of the picked day, whatever the local time', () => {
      expect(toUtcMidnightIso(new Date(2026, 11, 4))).toBe('2026-12-04T00:00:00Z');
      expect(toUtcMidnightIso(new Date(2026, 11, 4, 23, 59))).toBe('2026-12-04T00:00:00Z');
      expect(toUtcMidnightIso(new Date(2026, 0, 1, 0, 1))).toBe('2026-01-01T00:00:00Z');
    });
  });

  describe('toUtcEndOfDayIso', () => {
    it('should return the last second of the day in UTC', () => {
      expect(toUtcEndOfDayIso(new Date(2026, 1, 28, 8))).toBe('2026-02-28T23:59:59Z');
    });
  });

  describe('utcIsoToLocalDate', () => {
    it('should keep the UTC calendar day', () => {
      const date = utcIsoToLocalDate('2026-12-04T00:00:00Z')!;
      expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 11, 4]);
    });

    it('should round-trip with toUtcMidnightIso', () => {
      const iso = '2024-02-29T00:00:00Z';
      expect(toUtcMidnightIso(utcIsoToLocalDate(iso)!)).toBe(iso);
    });

    it('should use the UTC day of instants with a time', () => {
      const date = utcIsoToLocalDate('2026-03-31T23:30:00Z')!;
      expect(date.getDate()).toBe(31);
    });

    it('should return null for empty or invalid values', () => {
      expect(utcIsoToLocalDate(undefined)).toBeNull();
      expect(utcIsoToLocalDate('')).toBeNull();
      expect(utcIsoToLocalDate('not a date')).toBeNull();
    });
  });

  describe('iso days', () => {
    it('should format and parse YYYY-MM-DD', () => {
      expect(toIsoDay(new Date(2026, 0, 5))).toBe('2026-01-05');
      const date = fromIsoDay('2026-01-05')!;
      expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 0, 5]);
    });

    it('should reject invalid days', () => {
      expect(fromIsoDay('2026-02-30')).toBeNull();
      expect(fromIsoDay('2026-1-5')).toBeNull();
      expect(fromIsoDay(null)).toBeNull();
    });
  });

  describe('formatUtcDate', () => {
    it('should display the UTC day without shift', () => {
      expect(formatUtcDate('2026-12-04T00:00:00Z', 'en', {year: 'numeric', month: '2-digit', day: '2-digit'})).toBe('12/04/2026');
      expect(formatUtcDate('2026-12-04T00:00:00Z', 'fr', {year: 'numeric', month: '2-digit', day: '2-digit'})).toBe('04/12/2026');
      expect(formatUtcDate('2026-12-04T23:59:59Z', 'fr', {day: 'numeric'})).toBe('4');
    });

    it('should return an empty string for empty or invalid values', () => {
      expect(formatUtcDate(null, 'en')).toBe('');
      expect(formatUtcDate('nope', 'en')).toBe('');
    });
  });
});

describe('chart dates', () => {
  it('should format months, days and weeks for the locale', () => {
    expect(formatChartDate('2026-01', 'fr', 'month')).toBe('janv. 26');
    expect(formatChartDate('2026-01', 'en', 'month', 'full')).toBe('January 2026');
    expect(formatChartDate('2026-12-12', 'fr', 'day')).toBe('12 déc.');
    expect(formatChartDate('2026-12-12', 'fr', 'day', 'full')).toBe('12 déc. 2026');
    expect(formatChartDate('2026-12-13', 'fr', 'week', 'full', false, 'Semaine du')).toBe('Semaine du 7 déc. 2026');
    expect(formatChartDate('2026-12-31', 'fr', 'month')).toBe('déc. 26');
    expect(formatChartDate('nope', 'fr', 'day')).toBe('nope');
  });

  it('should guess the granularity and the year span', () => {
    expect(guessGranularity(['2026-01', '2026-02'])).toBe('month');
    expect(guessGranularity(['2026-01-03', '2026-01-04', '2026-01-11', '2026-01-18'])).toBe('week');
    expect(guessGranularity(['2026-01-01', '2026-01-02'])).toBe('day');
    expect(guessGranularity(['2026-01-31', '2026-02-28'])).toBe('month');
    expect(spansYears(['2025-01-01', '2026-01-01'])).toBe(true);
    expect(spansYears(['2026-01-01', '2026-03-01'])).toBe(false);
  });
});
