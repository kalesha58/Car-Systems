import { BusinessRegistration } from '../models/BusinessRegistration';
import { IServiceDocument } from '../models/Service';
import { ServiceSlot, ServiceSlotType } from '../models/ServiceSlot';
import { getISTDateString } from '../utils/istTime';
import { logger } from '../utils/logger';

/**
 * Slots are created automatically from the dealer's working days/hours (set during business
 * registration) the first time a day is looked at, by a customer or by the dealer.
 * Existing slots are never overwritten, so a slot the dealer blocked stays blocked.
 * Tyre services keep their manually created slots (admin/dealer flow) and are skipped here.
 */

export const DEFAULT_OPEN_MINUTES = 9 * 60; // 9:00 AM
export const DEFAULT_CLOSE_MINUTES = 18 * 60; // 6:00 PM
export const DEFAULT_WORKING_DAYS = [1, 2, 3, 4, 5, 6]; // Mon–Sat
export const MAX_DAYS_AHEAD = 60;

const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const dayIndex = (name: string): number => {
  const key = name.trim().toLowerCase();
  if (key.length < 3) return -1;
  return DAY_NAMES.findIndex(d => d.startsWith(key.slice(0, 3)));
};

/** "9:00 AM", "9 AM", "09:00", "18:30" → minutes since midnight, or null. */
export const parseClockTime = (value?: string | null): number | null => {
  const text = value?.trim();
  if (!text) return null;
  const m = text.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!m) return null;
  let hours = Number(m[1]);
  const minutes = m[2] ? Number(m[2]) : 0;
  const period = m[3]?.toLowerCase();
  if (minutes > 59) return null;
  if (period) {
    if (hours < 1 || hours > 12) return null;
    if (period === 'am' && hours === 12) hours = 0;
    if (period === 'pm' && hours !== 12) hours += 12;
  } else if (hours > 23) {
    return null;
  }
  return hours * 60 + minutes;
};

/** "Monday,Tuesday", "Mon - Sat", "Monday–Saturday" → weekday numbers (0 = Sunday). */
export const parseWorkingDays = (value?: string | null): number[] => {
  const text = value?.trim();
  if (!text) return DEFAULT_WORKING_DAYS;
  const days = new Set<number>();
  for (const part of text.split(',')) {
    const range = part.split(/\s*[–—-]\s*/).filter(Boolean);
    if (range.length === 2) {
      const start = dayIndex(range[0]);
      const end = dayIndex(range[1]);
      if (start >= 0 && end >= 0) {
        for (let i = start; ; i = (i + 1) % 7) {
          days.add(i);
          if (i === end) break;
        }
      }
    } else if (range.length === 1) {
      const i = dayIndex(range[0]);
      if (i >= 0) days.add(i);
    }
  }
  return days.size ? Array.from(days).sort() : DEFAULT_WORKING_DAYS;
};

const toHHmm = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Back-to-back slots that fit fully inside opening hours. */
export const buildSlotTimes = (
  openMinutes: number,
  closeMinutes: number,
  lengthMinutes: number,
): Array<{ startTime: string; endTime: string }> => {
  const out: Array<{ startTime: string; endTime: string }> = [];
  if (lengthMinutes <= 0 || closeMinutes <= openMinutes) return out;
  for (let start = openMinutes; start + lengthMinutes <= closeMinutes; start += lengthMinutes) {
    out.push({ startTime: toHHmm(start), endTime: toHHmm(start + lengthMinutes) });
  }
  return out;
};

/** Weekday (0 = Sunday) of a YYYY-MM-DD calendar date, independent of server timezone. */
export const weekdayOf = (dateStr: string): number => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

/** The stored `date` for a slot day. Must match the lookup in getAvailableSlots. */
export const slotDayStart = (dateStr: string): Date => {
  const date = new Date(dateStr);
  date.setHours(0, 0, 0, 0);
  return date;
};

const addDays = (dateStr: string, days: number): string => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};

export interface IDealerSchedule {
  workingDays: number[];
  openMinutes: number;
  closeMinutes: number;
}

export const getDealerSchedule = async (dealerId: string): Promise<IDealerSchedule> => {
  const reg = await BusinessRegistration.findById(dealerId).select('workingDays workingHours').lean();
  const open = parseClockTime(reg?.workingHours?.open);
  const close = parseClockTime(reg?.workingHours?.close);
  const valid = open !== null && close !== null && close > open;
  return {
    workingDays: parseWorkingDays(reg?.workingDays),
    openMinutes: valid ? open : DEFAULT_OPEN_MINUTES,
    closeMinutes: valid ? close : DEFAULT_CLOSE_MINUTES,
  };
};

export const slotLengthFor = (service: Pick<IServiceDocument, 'slotDurationMinutes' | 'durationMinutes'>): number =>
  service.slotDurationMinutes || service.durationMinutes || 60;

/**
 * Make sure the given day has slots for this service. Safe to call repeatedly and concurrently:
 * inserts only missing slots (upsert on the unique serviceId+date+startTime+serviceType index).
 */
export const ensureSlotsForDate = async (
  service: IServiceDocument,
  dateStr: string,
  slotType?: ServiceSlotType,
): Promise<void> => {
  if (service.serviceType === 'tire_service' || service.isActive === false) return;
  const day = dateStr.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;

  const today = getISTDateString();
  if (day < today || day > addDays(today, MAX_DAYS_AHEAD)) return;

  const schedule = await getDealerSchedule(service.dealerId);
  if (!schedule.workingDays.includes(weekdayOf(day))) return;

  const times = buildSlotTimes(schedule.openMinutes, schedule.closeMinutes, slotLengthFor(service));
  if (times.length === 0) return;

  const serviceId = String(service._id);
  const date = slotDayStart(day);
  const type: ServiceSlotType = slotType ?? (service.homeService ? 'home' : 'center');
  const maxBookings = Math.max(1, service.maxBookingsPerSlot ?? 1);

  try {
    await ServiceSlot.bulkWrite(
      times.map(t => ({
        updateOne: {
          filter: { serviceId, date, startTime: t.startTime, serviceType: type },
          update: {
            $setOnInsert: {
              serviceId,
              date,
              startTime: t.startTime,
              endTime: t.endTime,
              serviceType: type,
              maxBookings,
              currentBookings: 0,
              isAvailable: true,
              blockedByDealer: false,
            },
          },
          upsert: true,
        },
      })),
      { ordered: false },
    );
  } catch (error: any) {
    // Duplicate-key races between two concurrent requests are harmless: the slot exists.
    if (error?.code !== 11000) {
      logger.error('Error generating service slots:', error);
      throw error;
    }
  }
};
