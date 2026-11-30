jest.mock('../../models/BusinessRegistration', () => ({
  BusinessRegistration: { findById: jest.fn() },
}));
jest.mock('../../models/ServiceSlot', () => ({
  ServiceSlot: { bulkWrite: jest.fn(async () => ({})) },
}));
jest.mock('../../utils/istTime', () => ({
  getISTDateString: jest.fn(() => '2026-11-30'), // a Monday
}));

import { BusinessRegistration } from '../../models/BusinessRegistration';
import { ServiceSlot } from '../../models/ServiceSlot';
import { ensureSlotsForDate } from '../slotGenerationService';

const mockHours = (reg: unknown) =>
  (BusinessRegistration.findById as jest.Mock).mockReturnValue({
    select: () => ({ lean: async () => reg }),
  });

const washService = (overrides: Record<string, unknown> = {}) =>
  ({
    _id: 'svc1',
    dealerId: 'dealer1',
    serviceType: 'car_wash',
    isActive: true,
    homeService: true,
    durationMinutes: 60,
    slotDurationMinutes: undefined,
    maxBookingsPerSlot: 2,
    ...overrides,
  }) as any;

const upsertedStarts = () =>
  ((ServiceSlot.bulkWrite as jest.Mock).mock.calls[0][0] as any[]).map(op => op.updateOne.filter.startTime);

describe('ensureSlotsForDate', () => {
  beforeEach(() => jest.clearAllMocks());

  it('creates slots from the dealer working hours, without overwriting existing ones', async () => {
    mockHours({ workingDays: 'Monday,Tuesday', workingHours: { open: '9:00 AM', close: '12:00 PM' } });
    await ensureSlotsForDate(washService(), '2026-12-01'); // Tuesday

    expect(upsertedStarts()).toEqual(['09:00', '10:00', '11:00']);
    const op = (ServiceSlot.bulkWrite as jest.Mock).mock.calls[0][0][0].updateOne;
    expect(op.upsert).toBe(true);
    expect(op.update.$setOnInsert).toMatchObject({ serviceType: 'home', maxBookings: 2, blockedByDealer: false });
    expect(op.update.$set).toBeUndefined();
  });

  it('uses the slot length when set', async () => {
    mockHours({ workingDays: 'Monday', workingHours: { open: '10:00 AM', close: '11:30 AM' } });
    await ensureSlotsForDate(washService({ slotDurationMinutes: 30 }), '2026-11-30');
    expect(upsertedStarts()).toEqual(['10:00', '10:30', '11:00']);
  });

  it('skips non-working days, past days, tyre services and paused services', async () => {
    mockHours({ workingDays: 'Monday', workingHours: { open: '9:00 AM', close: '6:00 PM' } });
    await ensureSlotsForDate(washService(), '2026-12-01'); // Tuesday: closed
    await ensureSlotsForDate(washService(), '2026-11-23'); // past Monday
    await ensureSlotsForDate(washService({ serviceType: 'tire_service' }), '2026-11-30');
    await ensureSlotsForDate(washService({ isActive: false }), '2026-11-30');
    expect(ServiceSlot.bulkWrite).not.toHaveBeenCalled();
  });

  it('falls back to Mon–Sat 9 AM–6 PM when the dealer has no hours saved', async () => {
    mockHours(null);
    await ensureSlotsForDate(washService(), '2026-11-30');
    expect(upsertedStarts()).toHaveLength(9); // 9:00 … 17:00
  });

  it('uses the requested slot type from the customer flow', async () => {
    mockHours(null);
    await ensureSlotsForDate(washService(), '2026-11-30', 'center');
    const op = (ServiceSlot.bulkWrite as jest.Mock).mock.calls[0][0][0].updateOne;
    expect(op.filter.serviceType).toBe('center');
  });

  it('ignores duplicate-key races', async () => {
    mockHours(null);
    (ServiceSlot.bulkWrite as jest.Mock).mockRejectedValueOnce(Object.assign(new Error('dup'), { code: 11000 }));
    await expect(ensureSlotsForDate(washService(), '2026-11-30')).resolves.toBeUndefined();
  });
});
