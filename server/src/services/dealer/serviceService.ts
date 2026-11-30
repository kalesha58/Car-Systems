import { Service, IServiceDocument } from '../../models/Service';
import { ServiceSlot } from '../../models/ServiceSlot';
import { slotDayStart } from '../slotGenerationService';
import { getISTDateString } from '../../utils/istTime';
import {
  IDealerService,
  ICreateDealerServiceRequest,
  IUpdateDealerServiceRequest,
  IUpdateServiceStatusRequest,
  IGetDealerServicesRequest,
} from '../../types/dealer/service';
import { NotFoundError, AppError, ForbiddenError } from '../../utils/errorHandler';
import { logger } from '../../utils/logger';
import { IPaginationResponse } from '../../types/admin';
import { resolveVehicleBrandModelStrings } from '../../utils/vehicleProductMapping';
import { getSectionByServiceType } from '../../data/serviceCategoryConfig';
import {
  addSubCategoryFilter,
  normalizeSubCategories,
  readSubCategories,
} from '../../utils/serviceSubCategories';

const validateServiceSubCategories = (
  serviceType: string | undefined,
  subCategories: string[],
): void => {
  if (!serviceType || serviceType === 'general' || subCategories.length === 0) {
    return;
  }

  const section = getSectionByServiceType(serviceType as any);
  if (!section || section.subcategories.length === 0) {
    return;
  }

  const validIds = section.subcategories.map(s => s.id);
  const invalid = subCategories.find(id => !validIds.includes(id));
  if (invalid) {
    throw new AppError(`Invalid subcategory "${invalid}" for service type ${serviceType}`, 400);
  }
};

/**
 * Keep auto-created future slots in line with the service's slot settings.
 * Slots that already have bookings, or that the dealer blocked, are left alone.
 */
const refreshFutureSlots = async (
  serviceId: string,
  service: IServiceDocument,
  changes: { scheduleChanged: boolean; capacityChanged: boolean },
): Promise<void> => {
  if (!changes.scheduleChanged && !changes.capacityChanged) return;
  const untouched = {
    serviceId,
    date: { $gte: slotDayStart(getISTDateString()) },
    currentBookings: 0,
    blockedByDealer: { $ne: true },
  };
  if (changes.scheduleChanged) {
    // Removed slots are re-created with the new length the next time the day is opened.
    await ServiceSlot.deleteMany(untouched);
  } else {
    const maxBookings = Math.max(1, service.maxBookingsPerSlot ?? 1);
    await ServiceSlot.updateMany(untouched, { $set: { maxBookings, isAvailable: true } });
  }
};

/**
 * Convert service document to dealer service interface
 */
const serviceToDealerService = (doc: IServiceDocument): IDealerService => {
  return {
    id: (doc._id as any).toString(),
    dealerId: doc.dealerId,
    name: doc.name,
    price: doc.price,
    durationMinutes: doc.durationMinutes,
    homeService: doc.homeService,
    description: doc.description,
    category: doc.category,
    images: doc.images,
    location: doc.location,
    isActive: doc.isActive !== undefined ? doc.isActive : true,
    serviceType: doc.serviceType,
    vehicleType: doc.vehicleType,
    vehicleModel: doc.vehicleModel,
    vehicleBrand: doc.vehicleBrand,
    serviceSubCategory: doc.serviceSubCategory,
    serviceSubCategories: readSubCategories(doc),
    vehicleBrandId: doc.vehicleBrandId,
    vehicleModelId: doc.vehicleModelId,
    servicePackage: doc.servicePackage,
    slotBookingEnabled: doc.slotBookingEnabled,
    slotDurationMinutes: doc.slotDurationMinutes,
    maxBookingsPerSlot: doc.maxBookingsPerSlot ?? 1,
    serviceCoverageAreas: doc.serviceCoverageAreas,
    travelFeeEnabled: doc.travelFeeEnabled,
    travelFeeFreeKm: doc.travelFeeFreeKm,
    travelFeePerKm: doc.travelFeePerKm,
    createdAt: doc.createdAt?.toISOString() || new Date().toISOString(),
    updatedAt: doc.updatedAt?.toISOString() || new Date().toISOString(),
  };
};

/**
 * Get all services for a dealer
 */
export const getDealerServices = async (
  dealerId: string,
  query: IGetDealerServicesRequest,
): Promise<{ services: IDealerService[]; pagination: IPaginationResponse }> => {
  try {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const filter: any = { dealerId };

    if (query.category) {
      filter.category = query.category;
    }

    if (query.homeService !== undefined) {
      filter.homeService = query.homeService;
    }

    if (query.vehicleType) {
      filter.vehicleType = query.vehicleType;
    }

    if (query.vehicleModel) {
      filter.vehicleModel = { $regex: query.vehicleModel, $options: 'i' };
    }

    if (query.vehicleBrand) {
      filter.vehicleBrand = { $regex: query.vehicleBrand, $options: 'i' };
    }

    if (query.serviceType) {
      filter.serviceType = query.serviceType;
    }

    if (query.serviceSubCategory) {
      addSubCategoryFilter(filter, query.serviceSubCategory);
    }

    if (query.isActive !== undefined) {
      filter.isActive = query.isActive;
    }

    if (query.search) {
      filter.$or = [
        { name: { $regex: query.search, $options: 'i' } },
        { description: { $regex: query.search, $options: 'i' } },
      ];
    }

    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder === 'asc' ? 1 : -1;
    const sort: any = { [sortBy]: sortOrder };

    const [services, total] = await Promise.all([
      Service.find(filter).sort(sort).skip(skip).limit(limit),
      Service.countDocuments(filter),
    ]);

    return {
      services: services.map(serviceToDealerService),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  } catch (error) {
    logger.error('Error getting dealer services:', error);
    throw error;
  }
};

/**
 * Get service by ID
 */
export const getDealerServiceById = async (
  serviceId: string,
  dealerId: string,
): Promise<IDealerService> => {
  try {
    const service = await Service.findById(serviceId);

    if (!service) {
      throw new NotFoundError('Service not found');
    }

    // Verify dealer owns this service
    if (service.dealerId !== dealerId) {
      throw new ForbiddenError('Unauthorized to access this service');
    }

    return serviceToDealerService(service);
  } catch (error) {
    logger.error('Error getting dealer service by ID:', error);
    throw error;
  }
};

/**
 * Create service
 */
export const createDealerService = async (
  dealerId: string,
  data: ICreateDealerServiceRequest,
): Promise<IDealerService> => {
  try {
    // Validate required fields
    if (!data.name?.trim()) {
      throw new AppError('Service name is required', 400);
    }

    if (data.price === undefined || data.price < 0) {
      throw new AppError('Price must be a non-negative number', 400);
    }

    if (!data.durationMinutes || data.durationMinutes < 1) {
      throw new AppError('Duration must be at least 1 minute', 400);
    }

    if (data.durationMinutes > 24 * 60) {
      throw new AppError('Duration cannot exceed 24 hours', 400);
    }

    if (data.homeService === undefined) {
      throw new AppError('Home service flag is required', 400);
    }

    // Validate location if provided
    if (data.location) {
      if (data.location.latitude === undefined || data.location.longitude === undefined) {
        throw new AppError('Both latitude and longitude are required if location is provided', 400);
      }

      if (data.location.latitude < -90 || data.location.latitude > 90) {
        throw new AppError('Latitude must be between -90 and 90', 400);
      }

      if (data.location.longitude < -180 || data.location.longitude > 180) {
        throw new AppError('Longitude must be between -180 and 180', 400);
      }
    }

    let vehicleBrand = data.vehicleBrand?.trim();
    let vehicleModel = data.vehicleModel?.trim();
    if (data.vehicleBrandId) {
      const resolved = await resolveVehicleBrandModelStrings(data.vehicleBrandId, data.vehicleModelId);
      vehicleBrand = resolved.brand || vehicleBrand;
      vehicleModel = resolved.vehicleModel || vehicleModel;
    }

    const subCategories = normalizeSubCategories(data.serviceSubCategories, data.serviceSubCategory);
    validateServiceSubCategories(data.serviceType, subCategories);

    const service = new Service({
      dealerId,
      name: data.name.trim(),
      price: data.price,
      durationMinutes: data.durationMinutes,
      homeService: data.homeService,
      description: data.description?.trim(),
      category: data.category?.trim(),
      images: data.images || [],
      location: data.location,
      isActive: data.isActive !== undefined ? data.isActive : true,
      serviceType: data.serviceType,
      vehicleType: data.vehicleType,
      vehicleBrand,
      vehicleModel,
      vehicleBrandId: data.vehicleBrandId,
      vehicleModelId: data.vehicleModelId,
      serviceSubCategory: subCategories[0],
      serviceSubCategories: subCategories,
      servicePackage: data.servicePackage,
      slotBookingEnabled:
        data.serviceType === 'tire_service' ? true : data.slotBookingEnabled,
      slotDurationMinutes: data.slotDurationMinutes,
      maxBookingsPerSlot: data.maxBookingsPerSlot,
      serviceCoverageAreas: data.serviceCoverageAreas?.trim(),
      travelFeeEnabled: data.travelFeeEnabled ?? false,
      travelFeeFreeKm: data.travelFeeFreeKm,
      travelFeePerKm: data.travelFeePerKm,
    });

    await service.save();

    logger.info(`Service created for dealer: ${dealerId}`);

    return serviceToDealerService(service);
  } catch (error) {
    logger.error('Error creating dealer service:', error);
    throw error;
  }
};

/**
 * Update service
 */
export const updateDealerService = async (
  serviceId: string,
  dealerId: string,
  data: IUpdateDealerServiceRequest,
): Promise<IDealerService> => {
  try {
    const service = await Service.findById(serviceId);

    if (!service) {
      throw new NotFoundError('Service not found');
    }

    // Verify dealer owns this service
    if (service.dealerId !== dealerId) {
      throw new ForbiddenError('Unauthorized to update this service');
    }

    if (data.name !== undefined) {
      if (!data.name.trim()) {
        throw new AppError('Service name cannot be empty', 400);
      }
      service.name = data.name.trim();
    }

    if (data.price !== undefined) {
      if (data.price < 0) {
        throw new AppError('Price must be a non-negative number', 400);
      }
      service.price = data.price;
    }

    if (data.durationMinutes !== undefined) {
      if (data.durationMinutes < 1) {
        throw new AppError('Duration must be at least 1 minute', 400);
      }

      if (data.durationMinutes > 24 * 60) {
        throw new AppError('Duration cannot exceed 24 hours', 400);
      }
      service.durationMinutes = data.durationMinutes;
    }

    if (data.homeService !== undefined) {
      service.homeService = data.homeService;
    }

    if (data.description !== undefined) {
      service.description = data.description?.trim();
    }

    if (data.category !== undefined) {
      service.category = data.category?.trim();
    }

    if (data.location !== undefined) {
      if (data.location) {
        if (
          data.location.latitude === undefined ||
          data.location.longitude === undefined
        ) {
          throw new AppError('Both latitude and longitude are required if location is provided', 400);
        }

        if (data.location.latitude < -90 || data.location.latitude > 90) {
          throw new AppError('Latitude must be between -90 and 90', 400);
        }

        if (data.location.longitude < -180 || data.location.longitude > 180) {
          throw new AppError('Longitude must be between -180 and 180', 400);
        }
      }
      service.location = data.location;
    }

    if (data.images !== undefined) {
      if (!Array.isArray(data.images)) {
        throw new AppError('Images must be an array', 400);
      }
      service.images = data.images;
    }

    if (data.serviceType !== undefined) service.serviceType = data.serviceType;
    if (data.vehicleType !== undefined) service.vehicleType = data.vehicleType;
    if (data.serviceSubCategories !== undefined || data.serviceSubCategory !== undefined) {
      const subCategories = normalizeSubCategories(
        data.serviceSubCategories,
        data.serviceSubCategory,
      );
      service.serviceSubCategory = subCategories[0];
      service.serviceSubCategories = subCategories;
    }
    validateServiceSubCategories(data.serviceType ?? service.serviceType, readSubCategories(service));
    if (data.servicePackage !== undefined) service.servicePackage = data.servicePackage;
    if (data.slotBookingEnabled !== undefined) service.slotBookingEnabled = data.slotBookingEnabled;
    if (data.slotDurationMinutes !== undefined) service.slotDurationMinutes = data.slotDurationMinutes;
    if (data.maxBookingsPerSlot !== undefined) service.maxBookingsPerSlot = data.maxBookingsPerSlot;
    if (data.isActive !== undefined) service.isActive = data.isActive;
    if (data.serviceCoverageAreas !== undefined) {
      service.serviceCoverageAreas = data.serviceCoverageAreas?.trim() || undefined;
    }
    if (data.travelFeeEnabled !== undefined) service.travelFeeEnabled = data.travelFeeEnabled;
    if (data.travelFeeFreeKm !== undefined) service.travelFeeFreeKm = data.travelFeeFreeKm;
    if (data.travelFeePerKm !== undefined) service.travelFeePerKm = data.travelFeePerKm;

    if (data.vehicleBrandId !== undefined) {
      service.vehicleBrandId = data.vehicleBrandId || undefined;
      if (data.vehicleBrandId) {
        const resolved = await resolveVehicleBrandModelStrings(
          data.vehicleBrandId,
          data.vehicleModelId || service.vehicleModelId,
        );
        if (resolved.brand) service.vehicleBrand = resolved.brand;
      }
    } else if (data.vehicleBrand !== undefined) {
      service.vehicleBrand = data.vehicleBrand?.trim();
    }

    if (data.vehicleModelId !== undefined) {
      service.vehicleModelId = data.vehicleModelId || undefined;
      if (data.vehicleModelId && service.vehicleBrandId) {
        const resolved = await resolveVehicleBrandModelStrings(service.vehicleBrandId, data.vehicleModelId);
        if (resolved.vehicleModel) service.vehicleModel = resolved.vehicleModel;
      }
    } else if (data.vehicleModel !== undefined) {
      service.vehicleModel = data.vehicleModel?.trim();
    }

    const scheduleChanged =
      service.isModified('slotDurationMinutes') ||
      service.isModified('durationMinutes') ||
      service.isModified('homeService');
    const capacityChanged = service.isModified('maxBookingsPerSlot');

    await service.save();

    await refreshFutureSlots(serviceId, service, { scheduleChanged, capacityChanged });

    logger.info(`Service updated: ${serviceId}`);

    return serviceToDealerService(service);
  } catch (error) {
    logger.error('Error updating dealer service:', error);
    throw error;
  }
};

/**
 * Update service status
 */
export const updateServiceStatus = async (
  serviceId: string,
  dealerId: string,
  data: IUpdateServiceStatusRequest,
): Promise<IDealerService> => {
  try {
    const service = await Service.findById(serviceId);

    if (!service) {
      throw new NotFoundError('Service not found');
    }

    // Verify dealer owns this service
    if (service.dealerId !== dealerId) {
      throw new ForbiddenError('Unauthorized to update this service');
    }

    service.isActive = data.isActive;
    await service.save();

    logger.info(`Service status updated: ${serviceId} - isActive: ${data.isActive}`);

    return serviceToDealerService(service);
  } catch (error) {
    logger.error('Error updating service status:', error);
    throw error;
  }
};

/**
 * Toggle service status (enable/disable)
 */
export const toggleServiceStatus = async (
  serviceId: string,
  dealerId: string,
): Promise<IDealerService> => {
  try {
    const service = await Service.findById(serviceId);

    if (!service) {
      throw new NotFoundError('Service not found');
    }

    // Verify dealer owns this service
    if (service.dealerId !== dealerId) {
      throw new ForbiddenError('Unauthorized to update this service');
    }

    service.isActive = !service.isActive;
    await service.save();

    logger.info(`Service status toggled: ${serviceId} - isActive: ${service.isActive}`);

    return serviceToDealerService(service);
  } catch (error) {
    logger.error('Error toggling service status:', error);
    throw error;
  }
};

/**
 * Delete service
 */
export const deleteDealerService = async (serviceId: string, dealerId: string): Promise<void> => {
  try {
    const service = await Service.findById(serviceId);

    if (!service) {
      throw new NotFoundError('Service not found');
    }

    // Verify dealer owns this service
    if (service.dealerId !== dealerId) {
      throw new ForbiddenError('Unauthorized to delete this service');
    }

    // TODO: Check for active/upcoming bookings before deletion
    // For now, we'll allow deletion but this should be implemented

    await Service.findByIdAndDelete(serviceId);

    logger.info(`Service deleted: ${serviceId}`);
  } catch (error) {
    logger.error('Error deleting dealer service:', error);
    throw error;
  }
};

/**
 * Get services by category
 */
export const getServicesByCategory = async (
  dealerId: string,
  category: string,
  query: IGetDealerServicesRequest,
): Promise<{ services: IDealerService[]; pagination: IPaginationResponse }> => {
  try {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const filter: any = { dealerId, category };

    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder === 'asc' ? 1 : -1;
    const sort: any = { [sortBy]: sortOrder };

    const [services, total] = await Promise.all([
      Service.find(filter).sort(sort).skip(skip).limit(limit),
      Service.countDocuments(filter),
    ]);

    return {
      services: services.map(serviceToDealerService),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  } catch (error) {
    logger.error('Error getting services by category:', error);
    throw error;
  }
};

/**
 * Get home services
 */
export const getHomeServices = async (
  dealerId: string,
  query: IGetDealerServicesRequest,
): Promise<{ services: IDealerService[]; pagination: IPaginationResponse }> => {
  try {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const filter: any = { dealerId, homeService: true };

    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder === 'asc' ? 1 : -1;
    const sort: any = { [sortBy]: sortOrder };

    const [services, total] = await Promise.all([
      Service.find(filter).sort(sort).skip(skip).limit(limit),
      Service.countDocuments(filter),
    ]);

    return {
      services: services.map(serviceToDealerService),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  } catch (error) {
    logger.error('Error getting home services:', error);
    throw error;
  }
};

/**
 * Get active services for dealer
 */
export const getActiveDealerServices = async (
  dealerId: string,
  query: IGetDealerServicesRequest,
): Promise<{ services: IDealerService[]; pagination: IPaginationResponse }> => {
  try {
    // Note: Service model doesn't have isActive field
    // For now, return all services. This can be enhanced when isActive is added
    return getDealerServices(dealerId, query);
  } catch (error) {
    logger.error('Error getting active dealer services:', error);
    throw error;
  }
};

/**
 * Search services
 */
export const searchDealerServices = async (
  dealerId: string,
  query: IGetDealerServicesRequest,
): Promise<{ services: IDealerService[]; pagination: IPaginationResponse }> => {
  try {
    // Use the main getDealerServices which already supports search
    return getDealerServices(dealerId, query);
  } catch (error) {
    logger.error('Error searching dealer services:', error);
    throw error;
  }
};

/**
 * Update service images
 */
export const updateServiceImages = async (
  serviceId: string,
  dealerId: string,
  data: { images: string[] },
): Promise<IDealerService> => {
  try {
    const service = await Service.findById(serviceId);

    if (!service) {
      throw new NotFoundError('Service not found');
    }

    // Verify dealer owns this service
    if (service.dealerId !== dealerId) {
      throw new ForbiddenError('Unauthorized to update this service');
    }

    if (!Array.isArray(data.images)) {
      throw new AppError('Images must be an array', 400);
    }

    service.images = data.images;

    await service.save();

    logger.info(`Service images updated: ${serviceId}`);

    return serviceToDealerService(service);
  } catch (error) {
    logger.error('Error updating service images:', error);
    throw error;
  }
};



