import type { ImageSourcePropType } from 'react-native';

import MotonodeAppLogoAsset from './Motonode-App-Logo.png';
import TabletAuthHeroAsset from './tablet-auth-hero.jpg';

/**
 * Metro returns a numeric asset id; Vite returns a URL string.
 * Normalize so <Image source={...} /> works on native and web.
 */
export const MotonodeAppLogo: ImageSourcePropType =
  typeof MotonodeAppLogoAsset === 'string'
    ? { uri: MotonodeAppLogoAsset }
    : MotonodeAppLogoAsset;

/** Cinematic garage hero — used in the tablet split-screen auth layout. */
export const TabletAuthHero: ImageSourcePropType =
  typeof TabletAuthHeroAsset === 'string'
    ? { uri: TabletAuthHeroAsset }
    : TabletAuthHeroAsset;
