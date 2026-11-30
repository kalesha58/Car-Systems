import { Service } from '../../models/Service';
import { ServiceSlot } from '../../models/ServiceSlot';
import { NotFoundError, AppError, ForbiddenError } from '../../utils/errorHandler';
import { logger } from '../../utils/logger';
import {
  createSlot,
  ICreateServiceSlotRequest,
  IServiceSlot,
  slotToInterface,
} from '../serviceSlotService';
import { ensureSlotsForDate, slotDayStart } from '../slotGenerationService';

/** Slot management is open to every service type the dealer owns. */
export const assertDealerOwnsService = async (serviceId: string, dealerId: string) => {
  const service = await Service.findById(serviceId);
  if (!service) {
    throw new NotFoundError('Service not found');
  }
  if (service.dealerId !== dealerId) {
    throw new ForbiddenError('You do not own this service');
  }
  return service;
};

export const dealerCreateServiceSlot = async (
  dealerId: string,
  serviceId: string,
  data: Omit<ICreateServiceSlotRequest, 'serviceId'>,
): Promise<IServiceSlot> => {
  await assertDealerOwnsService(serviceId, dealerId);

  const slot = await createSlot({
    ...data,
    serviceId,
    maxBookings: data.maxBookings ?? 3,
  });

  await Service.findByIdAndUpdate(serviceId, {
    slotBookingEnabled: true,
  });

  return slot;
};

export interface IDealerListSlotsQuery {
  /** Single day (YYYY-MM-DD). Slots for that day are generated from working hours if missing. */
  date?: string;
  from?: string;
  to?: string;
}

export const dealerListServiceSlots = async (
  dealerId: string,
  serviceId: string,
  query: IDealerListSlotsQuery,
): Promise<IServiceSlot[]> => {
  const service = await assertDealerOwnsService(serviceId, dealerId);

  const filter: Record<string, unknown> = { serviceId };

  if (query.date) {
    const day = query.date.slice(0, 10);
    await ensureSlotsForDate(service, day);
    filter.date = slotDayStart(day);
  } else if (query.from || query.to) {
    const fromDate = query.from ? new Date(query.from) : new Date();
    fromDate.setHours(0, 0, 0, 0);
    const toDate = query.to ? new Date(query.to) : new Date(fromDate);
    toDate.setHours(23, 59, 59, 999);
    if (!query.to) {
      toDate.setDate(toDate.getDate() + 30);
    }
    filter.date = { $gte: fromDate, $lte: toDate };
  }

  const slots = await ServiceSlot.find(filter).sort({ date: 1, startTime: 1 });
  return slots.map(doc => slotToInterface(doc));
};

export const dealerUpdateServiceSlot = async (
  dealerId: string,
  serviceId: string,
  slotId: string,
  updates: { maxBookings?: number; blocked?: boolean },
): Promise<IServiceSlot> => {
  await assertDealerOwnsService(serviceId, dealerId);

  const slot = await ServiceSlot.findOne({ _id: slotId, serviceId });
  if (!slot) {
    throw new NotFoundError('Slot not found');
  }

  if (updates.maxBookings !== undefined) {
    const maxBookings = Number(updates.maxBookings);
    if (!Number.isInteger(maxBookings) || maxBookings < 1) {
      throw new AppError('maxBookings must be at least 1', 400);
    }
    if (maxBookings < slot.currentBookings) {
      throw new AppError(
        `Cannot set capacity below current bookings (${slot.currentBookings})`,
        400,
      );
    }
    slot.maxBookings = maxBookings;
    slot.isAvailable = slot.currentBookings < maxBookings;
  }

  // Blocking only stops new bookings; customers already booked in this slot keep their booking.
  if (updates.blocked !== undefined) {
    slot.blockedByDealer = Boolean(updates.blocked);
  }

  if (updates.maxBookings === undefined && updates.blocked === undefined) {
    throw new AppError('Nothing to update: send maxBookings and/or blocked', 400);
  }

  await slot.save();

  logger.info(`Dealer updated slot ${slotId}: ${JSON.stringify(updates)}`);
  return slotToInterface(slot);
};

export const dealerDeleteServiceSlot = async (
  dealerId: string,
  serviceId: string,
  slotId: string,
): Promise<void> => {
  await assertDealerOwnsService(serviceId, dealerId);

  const slot = await ServiceSlot.findOne({ _id: slotId, serviceId });
  if (!slot) {
    throw new NotFoundError('Slot not found');
  }

  if (slot.currentBookings > 0) {
    throw new AppError('Cannot delete a slot with active bookings', 400);
  }

  await ServiceSlot.deleteOne({ _id: slotId });
  logger.info(`Dealer deleted slot ${slotId}`);
};
