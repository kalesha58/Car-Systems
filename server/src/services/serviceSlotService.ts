import { ServiceSlot, IServiceSlotDocument } from '../models/ServiceSlot';
import { Service } from '../models/Service';
import { NotFoundError, AppError, ConflictError } from '../utils/errorHandler';
import { logger } from '../utils/logger';
import { getDealerBookingCapStatus } from './dealer/dealerBookingCapService';
import { createServiceBookingFromSlot, ICreateServiceBookingFromSlotParams } from './user/serviceBookingService';
import { filterVisibleSlots } from './slotVisibilityService';
import { isSlotEndTimePassed } from '../utils/istTime';
import { ensureSlotsForDate, slotDayStart } from './slotGenerationService';

export interface IServiceSlot {
  id: string;
  serviceId: string;
  date: string;
  startTime: string;
  endTime: string;
  serviceType: 'center' | 'home';
  maxBookings: number;
  currentBookings: number;
  isAvailable: boolean;
  blockedByDealer: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ICreateServiceSlotRequest {
  serviceId: string;
  date: string; // ISO date string
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  serviceType: 'center' | 'home';
  maxBookings?: number;
}

export interface IGetAvailableSlotsRequest {
  serviceId: string;
  date: string; // ISO date string
  serviceType?: 'center' | 'home';
}

export interface IGetAvailableSlotsResult {
  slots: IServiceSlot[];
  dailyCapReached: boolean;
  dailyBookingsCount: number;
  maxDailyBookings?: number;
}

export interface IBookSlotRequest {
  slotId: string;
  userId: string;
  serviceRequest?: string;
  vehicleId?: string;
  vehicleInfo?: ICreateServiceBookingFromSlotParams['vehicleInfo'];
  notes?: string;
  requestLocation?: ICreateServiceBookingFromSlotParams['requestLocation'];
}

export interface IBookSlotResult {
  slot: IServiceSlot;
  bookingId: string;
}

/**
 * Convert service slot document to interface
 */
export const slotToInterface = (doc: IServiceSlotDocument): IServiceSlot => {
  return {
    id: (doc._id as any).toString(),
    serviceId: doc.serviceId,
    date: doc.date.toISOString().split('T')[0], // YYYY-MM-DD
    startTime: doc.startTime,
    endTime: doc.endTime,
    serviceType: doc.serviceType,
    maxBookings: doc.maxBookings,
    currentBookings: doc.currentBookings,
    isAvailable: doc.isAvailable && !doc.blockedByDealer,
    blockedByDealer: Boolean(doc.blockedByDealer),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
};

/**
 * Create a new service slot
 */
export const createSlot = async (
  data: ICreateServiceSlotRequest,
): Promise<IServiceSlot> => {
  try {
    // Validate service exists
    const service = await Service.findById(data.serviceId);
    if (!service) {
      throw new NotFoundError('Service not found');
    }

    // Validate date is in the future
    const slotDate = new Date(data.date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    slotDate.setHours(0, 0, 0, 0);

    if (slotDate < today) {
      throw new AppError('Cannot create slots for past dates', 400);
    }

    // Validate time range
    const [startHour, startMin] = data.startTime.split(':').map(Number);
    const [endHour, endMin] = data.endTime.split(':').map(Number);
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;

    if (endMinutes <= startMinutes) {
      throw new AppError('End time must be after start time', 400);
    }

    // Check if slot already exists
    const existingSlot = await ServiceSlot.findOne({
      serviceId: data.serviceId,
      date: slotDate,
      startTime: data.startTime,
      serviceType: data.serviceType,
    });

    if (existingSlot) {
      throw new ConflictError('Slot already exists for this service, date, time, and type');
    }

    const slot = new ServiceSlot({
      serviceId: data.serviceId,
      date: slotDate,
      startTime: data.startTime,
      endTime: data.endTime,
      serviceType: data.serviceType,
      maxBookings: data.maxBookings || 1,
      currentBookings: 0,
      isAvailable: true,
    });

    await slot.save();

    logger.info(`Service slot created: ${slot._id} for service: ${data.serviceId}`);

    return slotToInterface(slot);
  } catch (error) {
    logger.error('Error creating service slot:', error);
    throw error;
  }
};

/**
 * Get available slots for a service and date
 */
export const getAvailableSlots = async (
  query: IGetAvailableSlotsRequest,
): Promise<IGetAvailableSlotsResult> => {
  try {
    const service = await Service.findById(query.serviceId);
    if (!service) {
      throw new NotFoundError('Service not found');
    }

    const dateString = query.date.split('T')[0];
    const capStatus = await getDealerBookingCapStatus(service.dealerId, dateString);

    if (capStatus.capReached) {
      return {
        slots: [],
        dailyCapReached: true,
        dailyBookingsCount: capStatus.currentCount,
        maxDailyBookings: capStatus.maxDailyBookings,
      };
    }

    await ensureSlotsForDate(service, dateString, query.serviceType);

    const slotDate = slotDayStart(dateString);

    const filter: any = {
      serviceId: query.serviceId,
      date: {
        $gte: slotDate,
        $lt: new Date(slotDate.getTime() + 24 * 60 * 60 * 1000),
      },
      isAvailable: true,
      blockedByDealer: { $ne: true },
    };

    if (query.serviceType) {
      filter.serviceType = query.serviceType;
    }

    const slots = await ServiceSlot.find(filter).sort({ startTime: 1 });

    const visibleSlots = await filterVisibleSlots(slots);

    return {
      slots: visibleSlots.map(slotToInterface),
      dailyCapReached: false,
      dailyBookingsCount: capStatus.currentCount,
      maxDailyBookings: capStatus.maxDailyBookings,
    };
  } catch (error) {
    logger.error('Error getting available slots:', error);
    throw error;
  }
};

/**
 * Book a slot (create ServiceBooking + increment currentBookings)
 */
export const bookSlot = async (request: IBookSlotRequest): Promise<IBookSlotResult> => {
  try {
    const slot = await ServiceSlot.findById(request.slotId);

    if (!slot) {
      throw new NotFoundError('Slot not found');
    }

    const service = await Service.findById(slot.serviceId);
    if (!service) {
      throw new NotFoundError('Service not found');
    }

    const dateString = slot.date.toISOString().split('T')[0];

    if (isSlotEndTimePassed(dateString, slot.endTime)) {
      throw new AppError('This time slot has already passed', 400);
    }

    const capStatus = await getDealerBookingCapStatus(service.dealerId, dateString);

    if (capStatus.capReached) {
      throw new AppError('Daily booking limit reached for this dealer', 400);
    }

    const updatedSlot = await ServiceSlot.findOneAndUpdate(
      {
        _id: request.slotId,
        blockedByDealer: { $ne: true },
        $expr: { $lt: ['$currentBookings', '$maxBookings'] },
      },
      [
        {
          $set: {
            currentBookings: { $add: ['$currentBookings', 1] },
            isAvailable: {
              $lt: [{ $add: ['$currentBookings', 1] }, '$maxBookings'],
            },
          },
        },
      ],
      { new: true },
    );

    if (!updatedSlot) {
      throw new AppError('Slot is not available for booking', 400);
    }

    let bookingId: string;
    try {
      bookingId = await createServiceBookingFromSlot({
        userId: request.userId,
        slot: updatedSlot,
        serviceRequest: request.serviceRequest,
        vehicleId: request.vehicleId,
        vehicleInfo: request.vehicleInfo,
        notes: request.notes,
        requestLocation: request.requestLocation,
      });
    } catch (bookingError) {
      await ServiceSlot.findByIdAndUpdate(request.slotId, {
        $inc: { currentBookings: -1 },
        $set: { isAvailable: true },
      });
      throw bookingError;
    }

    logger.info(`Slot booked: ${request.slotId}, currentBookings: ${updatedSlot.currentBookings}`);

    return {
      slot: slotToInterface(updatedSlot),
      bookingId,
    };
  } catch (error) {
    logger.error('Error booking slot:', error);
    throw error;
  }
};

/**
 * Cancel booking (decrement currentBookings)
 */
export const cancelBooking = async (slotId: string): Promise<IServiceSlot> => {
  try {
    const slot = await ServiceSlot.findById(slotId);

    if (!slot) {
      throw new NotFoundError('Slot not found');
    }

    if (slot.currentBookings <= 0) {
      throw new AppError('No bookings to cancel', 400);
    }

    slot.currentBookings -= 1;

    // Update availability if now has space
    if (slot.currentBookings < slot.maxBookings) {
      slot.isAvailable = true;
    }

    await slot.save();

    logger.info(`Booking cancelled for slot: ${slotId}, currentBookings: ${slot.currentBookings}`);

    return slotToInterface(slot);
  } catch (error) {
    logger.error('Error cancelling booking:', error);
    throw error;
  }
};

/**
 * Check if slot is available
 */
export const checkAvailability = async (slotId: string): Promise<boolean> => {
  try {
    const slot = await ServiceSlot.findById(slotId);

    if (!slot) {
      return false;
    }

    return slot.isAvailable && !slot.blockedByDealer && slot.currentBookings < slot.maxBookings;
  } catch (error) {
    logger.error('Error checking slot availability:', error);
    return false;
  }
};

/**
 * Prevent double booking - check if user already has a booking for this slot
 * Note: This would require a Booking model to track user bookings
 * For now, we'll rely on the slot's currentBookings counter
 */
export const preventDoubleBooking = async (
  slotId: string,
  userId: string,
): Promise<boolean> => {
  try {
    // This would need a Booking model to check user-specific bookings
    // For now, we'll just check slot availability
    const isAvailable = await checkAvailability(slotId);
    return isAvailable;
  } catch (error) {
    logger.error('Error checking double booking:', error);
    return false;
  }
};
