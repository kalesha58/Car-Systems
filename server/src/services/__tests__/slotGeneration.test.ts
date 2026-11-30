import {
  buildSlotTimes,
  parseClockTime,
  parseWorkingDays,
  slotLengthFor,
  weekdayOf,
} from '../slotGenerationService';

describe('parseClockTime', () => {
  it('reads the 12-hour format saved by business registration', () => {
    expect(parseClockTime('9:00 AM')).toBe(540);
    expect(parseClockTime('12:00 PM')).toBe(720);
    expect(parseClockTime('12:30 AM')).toBe(30);
    expect(parseClockTime('6:30 PM')).toBe(1110);
    expect(parseClockTime('9 AM')).toBe(540);
  });

  it('reads 24-hour times and rejects junk', () => {
    expect(parseClockTime('18:00')).toBe(1080);
    expect(parseClockTime('')).toBeNull();
    expect(parseClockTime('25:00')).toBeNull();
    expect(parseClockTime('13:00 PM')).toBeNull();
    expect(parseClockTime(undefined)).toBeNull();
  });
});

describe('parseWorkingDays', () => {
  it('reads comma lists and ranges (0 = Sunday)', () => {
    expect(parseWorkingDays('Monday,Tuesday,Saturday')).toEqual([1, 2, 6]);
    expect(parseWorkingDays('Mon - Sat')).toEqual([1, 2, 3, 4, 5, 6]);
    expect(parseWorkingDays('Monday–Sunday')).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(parseWorkingDays('Friday - Monday')).toEqual([0, 1, 5, 6]);
  });

  it('falls back to Mon–Sat when missing or unreadable', () => {
    expect(parseWorkingDays('')).toEqual([1, 2, 3, 4, 5, 6]);
    expect(parseWorkingDays('weekdays')).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('buildSlotTimes', () => {
  it('fills opening hours with back-to-back slots that fit fully', () => {
    expect(buildSlotTimes(540, 720, 60)).toEqual([
      { startTime: '09:00', endTime: '10:00' },
      { startTime: '10:00', endTime: '11:00' },
      { startTime: '11:00', endTime: '12:00' },
    ]);
    expect(buildSlotTimes(540, 630, 60)).toEqual([{ startTime: '09:00', endTime: '10:00' }]);
    expect(buildSlotTimes(600, 540, 30)).toEqual([]);
  });
});

describe('weekdayOf / slotLengthFor', () => {
  it('computes weekday from the calendar date', () => {
    expect(weekdayOf('2026-11-29')).toBe(0); // Sunday
    expect(weekdayOf('2026-11-30')).toBe(1); // Monday
  });

  it('prefers the slot length, then the service duration', () => {
    expect(slotLengthFor({ slotDurationMinutes: 30, durationMinutes: 90 })).toBe(30);
    expect(slotLengthFor({ durationMinutes: 90 } as any)).toBe(90);
    expect(slotLengthFor({} as any)).toBe(60);
  });
});
