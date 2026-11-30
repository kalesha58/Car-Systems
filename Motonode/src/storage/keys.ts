export const StorageKeys = {
  AUTH_TOKEN: 'auth_token',
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
  USER: 'motonode_user',
  ONBOARDED: 'motonode_onboarded',
  CART: 'motonode_cart',
  WISHLIST: 'motonode_wishlist',
  SAVED_POSTS: '@motonode_saved_posts',
  THEME_MODE: 'theme_mode',
  DEALER_TYPE: '@motonode_dealer_type',
  BUSINESS_PROFILE: '@motonode_business_profile',
  REGISTRATION_COMPLETED: '@motonode_registration_completed',
  DEALER_PRODUCTS: '@motonode_dealer_products',
  DEALER_VEHICLES: '@motonode_dealer_vehicles',
  DEALER_SERVICES: '@motonode_dealer_services',
  DEALER_ORDERS: '@motonode_dealer_orders',
  DRIVE_BOOKINGS: '@motonode_drive_bookings',
  CUSTOMER_BOOKINGS: '@motonode_customer_bookings',
  PHOTO_PERMISSION_RATIONALE: '@motonode_photo_permission_rationale',
  DEVICE_ID: '@motonode_device_id',
  PENDING_LOGIN_GREETING: '@motonode_pending_login_greeting',
  LAST_GREETING_SHOWN_AT: '@motonode_last_greeting_shown_at',
  SELECTED_DELIVERY_ADDRESS_ID: '@motonode_selected_delivery_address_id',
  /** Which account the saved dealer details belong to. */
  DEALER_OWNER_ID: '@motonode_dealer_owner_id',
} as const;

/**
 * Data that belongs to one account. Cleared on logout so the next person on the same phone
 * starts clean (e.g. a second dealer must not see the first dealer's registration details).
 */
export const USER_SCOPED_KEYS = [
  StorageKeys.DEALER_TYPE,
  StorageKeys.BUSINESS_PROFILE,
  StorageKeys.REGISTRATION_COMPLETED,
  StorageKeys.DEALER_OWNER_ID,
  StorageKeys.DEALER_PRODUCTS,
  StorageKeys.DEALER_VEHICLES,
  StorageKeys.DEALER_SERVICES,
  StorageKeys.DEALER_ORDERS,
  StorageKeys.DRIVE_BOOKINGS,
  StorageKeys.CUSTOMER_BOOKINGS,
  StorageKeys.CART,
  StorageKeys.WISHLIST,
  StorageKeys.SAVED_POSTS,
  StorageKeys.SELECTED_DELIVERY_ADDRESS_ID,
  StorageKeys.PENDING_LOGIN_GREETING,
];

export type StorageKey = (typeof StorageKeys)[keyof typeof StorageKeys];
