import {datePickerPattern, localeDatePickerPattern, parseLooseDate, formatChartDate, formatUtcDate, fromIsoDay, guessGranularity, spansYears, toIsoDay, toUtcEndOfDayIso, toUtcMidnightIso, utcIsoToLocalDate, toUtcIso, utcIsoToTime, parseLooseTime, formatTime} from './date';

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

describe('formatUtcDate with a user date format', () => {
  const iso = '2026-12-04T09:05:00Z';
  it('formats full dates in the chosen order', () => {
    expect(formatUtcDate(iso, 'en', {dateStyle: 'medium'}, 'dmy')).toBe('04/12/2026');
    expect(formatUtcDate(iso, 'fr', {dateStyle: 'medium'}, 'mdy')).toBe('12/04/2026');
    expect(formatUtcDate(iso, 'en', {dateStyle: 'medium'}, 'ymd')).toBe('2026-12-04');
  });
  it('keeps the time part', () => {
    expect(formatUtcDate(iso, 'fr', {dateStyle: 'medium', timeStyle: 'short'}, 'ymd')).toBe('2026-12-04 09:05');
  });
  it('leaves partial dates and auto untouched', () => {
    expect(formatUtcDate(iso, 'fr', {day: 'numeric'}, 'ymd')).toBe('4');
    expect(formatUtcDate(iso, 'en', {dateStyle: 'medium'}, 'auto')).toBe('Dec 4, 2026');
  });
});

describe('date picker input', () => {
  it('derives the picker pattern from the language', () => {
    expect(localeDatePickerPattern('fr')).toBe('dd/mm/yy');
    expect(localeDatePickerPattern('en')).toBe('mm/dd/yy');
    expect(localeDatePickerPattern('de')).toBe('dd.mm.yy');
    expect(datePickerPattern('auto', 'fr')).toBe('dd/mm/yy');
    expect(datePickerPattern('ymd', 'fr')).toBe('yy-mm-dd');
  });

  it('parses typed dates leniently in the pattern order', () => {
    const day = (d: Date | null) => d && toIsoDay(d);
    expect(day(parseLooseDate('25/11/2026', 'dd/mm/yy'))).toBe('2026-11-25');
    expect(day(parseLooseDate('25-11-2026', 'dd/mm/yy'))).toBe('2026-11-25');
    expect(day(parseLooseDate('25.11.26', 'dd/mm/yy'))).toBe('2026-11-25');
    expect(day(parseLooseDate('5/1/2026', 'dd/mm/yy'))).toBe('2026-01-05');
    expect(day(parseLooseDate('25112026', 'dd/mm/yy'))).toBe('2026-11-25');
    expect(day(parseLooseDate('11/25/2026', 'mm/dd/yy'))).toBe('2026-11-25');
    expect(day(parseLooseDate('2026.11.25', 'yy-mm-dd'))).toBe('2026-11-25');
  });

  it('rejects impossible dates', () => {
    expect(parseLooseDate('31/02/2026', 'dd/mm/yy')).toBeNull();
    expect(parseLooseDate('25/13/2026', 'dd/mm/yy')).toBeNull();
    expect(parseLooseDate('25/11', 'dd/mm/yy')).toBeNull();
    expect(parseLooseDate('', 'dd/mm/yy')).toBeNull();
  });
});

describe('toUtcIso / utcIsoToTime', () => {
  it('keeps the typed time as the UTC wall clock', () => {
    expect(toUtcIso(new Date(2025, 2, 4), '14:30')).toBe('2025-03-04T14:30:00Z');
    expect(toUtcIso(new Date(2025, 2, 4), '')).toBe('2025-03-04T00:00:00Z');
    expect(toUtcIso(new Date(2025, 2, 4), null)).toBe('2025-03-04T00:00:00Z');
  });

  it('reads the time back, empty at midnight', () => {
    expect(utcIsoToTime('2025-03-04T14:30:00Z')).toBe('14:30');
    expect(utcIsoToTime('2025-03-04T00:00:00Z')).toBe('');
    expect(utcIsoToTime(undefined)).toBe('');
  });
});

describe('parseLooseTime / formatTime', () => {
  it('accepts the usual typed forms', () => {
    for (const [text, expected] of [['14:30', '14:30'], ['1430', '14:30'], ['14h30', '14:30'], ['9', '09:00'], ['9.5', '09:05'], ['930', '09:30']]) {
      expect(formatTime(parseLooseTime(text))).toBe(expected);
    }
  });

  it('rejects invalid times', () => {
    expect(parseLooseTime('25:00')).toBeNull();
    expect(parseLooseTime('12:75')).toBeNull();
    expect(parseLooseTime('abc')).toBeNull();
  });
});
