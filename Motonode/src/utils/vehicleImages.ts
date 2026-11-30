import type { IDealerVehicle } from '@app-types/vehicle';

const UNSPLASH_16_9_PARAMS = 'q=85&w=1600&h=900&fit=crop&auto=format';

const CURATED_VEHICLE_PHOTOS = {
  kiaEv6: `https://images.unsplash.com/photo-1720594646721-09d43635faf8?${UNSPLASH_16_9_PARAMS}`,
  porsche911: `https://images.unsplash.com/photo-1503376780353-7e6692767b70?${UNSPLASH_16_9_PARAMS}`,
  porscheGt: `https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?${UNSPLASH_16_9_PARAMS}`,
  bmwSedan: `https://images.unsplash.com/photo-1555215695-3004980ad54e?${UNSPLASH_16_9_PARAMS}`,
  bmwCoupe: `https://images.unsplash.com/photo-1580273916550-e323be2ae537?${UNSPLASH_16_9_PARAMS}`,
  teslaShowroom: `https://images.unsplash.com/photo-1617788138017-80ad40651399?${UNSPLASH_16_9_PARAMS}`,
  showroomSedan: `https://images.unsplash.com/photo-1777175013305-a5825a89ec69?${UNSPLASH_16_9_PARAMS}`,
  showroomHatch: `https://images.unsplash.com/photo-1777175013243-434128865428?${UNSPLASH_16_9_PARAMS}`,
  showroomCoupe: `https://images.unsplash.com/photo-1683728960304-4e0c299359bf?${UNSPLASH_16_9_PARAMS}`,
  motorcycle: `https://images.unsplash.com/photo-1558981806-ec527fa84c39?${UNSPLASH_16_9_PARAMS}`,
} as const;

/** Known non-automotive or mismatched stock photo IDs in remote data. */
const BLOCKED_PHOTO_IDS = new Set([
  'photo-1607853202273-797f1c22a38e', // PS5 console
  'photo-1563720223185-11003d516935', // Range Rover used on Tesla listing
]);

const VEHICLE_GALLERY_OVERRIDES: Record<string, string[]> = {
  'kia ev6': [CURATED_VEHICLE_PHOTOS.kiaEv6],
  'porsche 911 carrera s': [CURATED_VEHICLE_PHOTOS.porsche911, CURATED_VEHICLE_PHOTOS.porscheGt],
  'bmw m4 competition': [CURATED_VEHICLE_PHOTOS.bmwSedan, CURATED_VEHICLE_PHOTOS.bmwCoupe],
  'x100 bmw': [CURATED_VEHICLE_PHOTOS.bmwCoupe, CURATED_VEHICLE_PHOTOS.bmwSedan],
  'bmw x100': [CURATED_VEHICLE_PHOTOS.bmwCoupe, CURATED_VEHICLE_PHOTOS.bmwSedan],
  'tesla model s plaid': [CURATED_VEHICLE_PHOTOS.teslaShowroom],
  'hero splendor': [CURATED_VEHICLE_PHOTOS.motorcycle],
  'honda amaze': [CURATED_VEHICLE_PHOTOS.showroomSedan, CURATED_VEHICLE_PHOTOS.showroomHatch],
};

function isLowQualitySource(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('data:image/')) return true;
  if (trimmed.includes('res.cloudinary.com/')) return true;
  for (const blocked of BLOCKED_PHOTO_IDS) {
    if (trimmed.includes(blocked)) return true;
  }
  return false;
}

function formatHighRes16x9(url: string): string {
  if (!url.includes('images.unsplash.com/photo-')) {
    return url;
  }
  const base = url.split('?')[0];
  return `${base}?${UNSPLASH_16_9_PARAMS}`;
}

export function getVehicleImages(
  vehicle: Pick<IDealerVehicle, 'vehicleType' | 'brand' | 'vehicleModel' | 'images'>,
): string[] {
  const key = `${vehicle.brand ?? ''} ${vehicle.vehicleModel ?? ''}`.trim().toLowerCase();
  const curated = VEHICLE_GALLERY_OVERRIDES[key];
  if (curated?.length) {
    return curated;
  }

  const cleaned = (vehicle.images ?? [])
    .filter((uri) => Boolean(uri) && !isLowQualitySource(uri))
    .map(formatHighRes16x9);

  if (cleaned.length > 0) {
    return Array.from(new Set(cleaned));
  }

  return vehicle.vehicleType === 'Bike'
    ? [CURATED_VEHICLE_PHOTOS.motorcycle]
    : [CURATED_VEHICLE_PHOTOS.showroomCoupe];
}

export function getPrimaryVehicleImage(
  vehicle: Pick<IDealerVehicle, 'vehicleType' | 'brand' | 'vehicleModel' | 'images'>,
): string {
  return getVehicleImages(vehicle)[0];
}
