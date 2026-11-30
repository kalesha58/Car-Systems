import {
  advanceTimeline,
  createServiceTimeline,
  createTestDriveTimeline,
  type BookingStatus,
  type CustomerBooking,
} from '@data/bookingsData';
import type { IServiceBooking, ServiceBookingStatus } from '../types/serviceBooking';
import type { ITestDrive, TestDriveStatus } from '../types/testDrive';

export function mapTestDriveStatus(status: TestDriveStatus): BookingStatus {
  if (status === 'approved') return 'confirmed';
  return status as BookingStatus;
}

export function mapServiceBookingStatus(status: ServiceBookingStatus): BookingStatus {
  const map: Record<ServiceBookingStatus, BookingStatus> = {
    new: 'pending',
    scheduled: 'confirmed',
    in_progress: 'in_progress',
    awaiting: 'in_progress',
    completed: 'completed',
    cancelled: 'cancelled',
  };
  return map[status];
}

export function mapTestDriveToCustomerBooking(td: ITestDrive): CustomerBooking {
  const status = mapTestDriveStatus(td.status);
  const timeline = createTestDriveTimeline();
  return {
    id: td.id,
    type: 'test_drive',
    customerId: td.userId,
    customerName: td.customerName ?? 'Customer',
    customerPhone: '',
    dealerId: td.dealerId,
    status,
    date: td.preferredDate,
    timeSlot: td.preferredTime,
    total: 0,
    createdAt: td.createdAt,
    vehicleListingId: td.vehicleId,
    vehicleName: td.vehicleLabel ?? '',
    vehicleBrand: '',
    vehicleImage: td.vehicleImage,
    dealerName: td.dealerName,
    notes: td.notes,
    paymentStatus: 'paid',
    timeline: advanceTimeline(timeline, status),
  };
}

export function mapServiceBookingToCustomerBooking(sb: IServiceBooking): CustomerBooking {
  const status = mapServiceBookingStatus(sb.status);
  const timeline = createServiceTimeline(true);
  const vehicleBrand = sb.vehicleInfo?.brand ?? '';
  const vehicleName = sb.vehicleInfo?.model ?? sb.vehicleName ?? '';
  const vehicleReg = sb.vehicleInfo?.registrationNumber ?? '';
  return {
    id: sb.id,
    type: 'service',
    customerId: sb.userId,
    customerName: sb.customerName ?? 'Customer',
    customerPhone: '',
    dealerId: sb.dealerId,
    status,
    date: sb.bookingDate,
    timeSlot: sb.bookingTime ?? '',
    total: 0,
    createdAt: sb.createdAt,
    serviceId: sb.serviceId,
    serviceName: sb.serviceName ?? sb.serviceRequest,
    vehicleBrand,
    vehicleName,
    vehicleReg,
    workshopName: sb.dealerName,
    workshopAddress: sb.requestLocation?.address,
    locationType: sb.requestLocation ? 'pickup' : 'workshop',
    notes: sb.notes,
    paymentStatus: 'paid',
    timeline: advanceTimeline(timeline, status),
  };
}

/** YYYY-MM-DD in the device's own timezone (toISOString would give the UTC date). */
export function toLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getBookingDateOptions(count = 7): { label: string; value: string }[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const value = toLocalDateString(d);
    let label: string;
    if (i === 0) label = 'Today';
    else if (i === 1) label = 'Tomorrow';
    else
      label = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    return { label, value };
  });
}

export function formatSlotTime(startTime: string): string {
  const [hours, minutes] = startTime.split(':').map(Number);
  if (Number.isNaN(hours)) return startTime;
  const period = hours >= 12 ? 'PM' : 'AM';
  const h = hours % 12 || 12;
  const m = minutes ? `:${String(minutes).padStart(2, '0')}` : '';
  return `${h}${m} ${period}`;
}

/** Convert display times like "10:00 AM" or "1:00 PM - 3:00 PM" to API HH:mm. */
export function toApiTimeHHmm(timeLabel: string): string {
  const start = (timeLabel.split(' - ')[0] ?? timeLabel).trim();
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(start)) {
    return start;
  }

  const match = start.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) {
    return start;
  }

  let hours = Number(match[1]);
  const minutes = match[2];
  const period = match[3].toUpperCase();

  if (period === 'PM' && hours !== 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;

  return `${String(hours).padStart(2, '0')}:${minutes}`;
}
