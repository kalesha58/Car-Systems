import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  BusinessProfile,
  DEFAULT_DEALER_CAPABILITIES,
  DealerCapabilities,
  DealerType,
  getCapabilitiesForDealerType,
  isKnownDealerType,
} from '@data/dealerData';
import { StorageKeys } from '@storage/index';
import { fetchDealerOnboarding } from '@services/dealer.service';
import { useAuth } from '@context/AuthContext';

interface DealerContextValue {
  dealerType: DealerType | null;
  businessProfile: BusinessProfile | null;
  registrationCompleted: boolean;
  capabilities: DealerCapabilities;
  isLoading: boolean;
  saveDealerType: (type: DealerType) => Promise<void>;
  saveBusinessProfile: (profile: BusinessProfile) => Promise<void>;
  completeRegistration: () => Promise<void>;
  resetRegistration: () => Promise<void>;
  /** Sync dealerType from server onboarding businessType (prefer server when valid). */
  hydrateDealerTypeFromServer: () => Promise<DealerType | null>;
}

const DealerContext = createContext<DealerContextValue | undefined>(undefined);

export function DealerProvider({ children }: { children: ReactNode }) {
  const [dealerType, setDealerType] = useState<DealerType | null>(null);
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile | null>(null);
  const [registrationCompleted, setRegistrationCompleted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const { user } = useAuth();
  const userId = user && !user.isGuest ? user.id : null;

  const capabilities = useMemo(
    () => getCapabilitiesForDealerType(dealerType),
    [dealerType],
  );

  // Reload whenever the signed-in account changes; never show another account's details.
  useEffect(() => {
    setDealerType(null);
    setBusinessProfile(null);
    setRegistrationCompleted(false);
    void loadDealerData(userId);
  }, [userId]);

  async function loadDealerData(currentUserId: string | null) {
    try {
      const [typeStr, profileStr, regStr, ownerId] = await Promise.all([
        AsyncStorage.getItem(StorageKeys.DEALER_TYPE),
        AsyncStorage.getItem(StorageKeys.BUSINESS_PROFILE),
        AsyncStorage.getItem(StorageKeys.REGISTRATION_COMPLETED),
        AsyncStorage.getItem(StorageKeys.DEALER_OWNER_ID),
      ]);

      // Details saved before owner tagging existed: keep them only if the server confirms this
      // account registered as that dealer type; otherwise they belong to someone else.
      let adoptLegacy = false;
      if (currentUserId && !ownerId && (typeStr || profileStr || regStr)) {
        try {
          const snapshot = await fetchDealerOnboarding();
          adoptLegacy = Boolean(snapshot.businessType) && snapshot.businessType === typeStr;
        } catch {
          adoptLegacy = false;
        }
        if (adoptLegacy) await AsyncStorage.setItem(StorageKeys.DEALER_OWNER_ID, currentUserId);
      }

      // Saved details from a different (or unknown) account: drop them.
      if (!currentUserId || (ownerId && ownerId !== currentUserId) || (!ownerId && !adoptLegacy && (typeStr || profileStr || regStr))) {
        await Promise.all(
          [
            StorageKeys.DEALER_TYPE,
            StorageKeys.BUSINESS_PROFILE,
            StorageKeys.REGISTRATION_COMPLETED,
            StorageKeys.DEALER_OWNER_ID,
          ].map((key) => AsyncStorage.removeItem(key)),
        );
        return;
      }

      if (isKnownDealerType(typeStr)) {
        setDealerType(typeStr);
      } else if (typeStr) {
        // Stale/unknown local value — clear so we can hydrate from server
        await AsyncStorage.removeItem(StorageKeys.DEALER_TYPE);
      }
      if (profileStr) {
        setBusinessProfile(JSON.parse(profileStr));
      }
      if (regStr) {
        setRegistrationCompleted(regStr === 'true');
      }
    } finally {
      setIsLoading(false);
    }
  }

  const markOwner = useCallback(async () => {
    if (userId) await AsyncStorage.setItem(StorageKeys.DEALER_OWNER_ID, userId);
  }, [userId]);

  const saveDealerType = useCallback(async (type: DealerType) => {
    await Promise.all([AsyncStorage.setItem(StorageKeys.DEALER_TYPE, type), markOwner()]);
    setDealerType(type);
  }, [markOwner]);

  const saveBusinessProfile = useCallback(async (profile: BusinessProfile) => {
    await Promise.all([
      AsyncStorage.setItem(StorageKeys.BUSINESS_PROFILE, JSON.stringify(profile)),
      markOwner(),
    ]);
    setBusinessProfile(profile);
  }, [markOwner]);

  const completeRegistration = useCallback(async () => {
    await Promise.all([AsyncStorage.setItem(StorageKeys.REGISTRATION_COMPLETED, 'true'), markOwner()]);
    setRegistrationCompleted(true);
  }, [markOwner]);

  const resetRegistration = useCallback(async () => {
    await Promise.all([
      AsyncStorage.removeItem(StorageKeys.DEALER_TYPE),
      AsyncStorage.removeItem(StorageKeys.BUSINESS_PROFILE),
      AsyncStorage.removeItem(StorageKeys.REGISTRATION_COMPLETED),
    ]);
    setDealerType(null);
    setBusinessProfile(null);
    setRegistrationCompleted(false);
  }, []);

  const hydrateDealerTypeFromServer = useCallback(async (): Promise<DealerType | null> => {
    try {
      const snapshot = await fetchDealerOnboarding();
      const serverType = snapshot.businessType;
      if (!isKnownDealerType(serverType)) {
        return null;
      }

      // Prefer server registration type over stale local storage
      await Promise.all([AsyncStorage.setItem(StorageKeys.DEALER_TYPE, serverType), markOwner()]);
      setDealerType(serverType);
      return serverType;
    } catch {
      return null;
    }
  }, [markOwner]);

  const value = useMemo(
    () => ({
      dealerType,
      businessProfile,
      registrationCompleted,
      capabilities: capabilities ?? DEFAULT_DEALER_CAPABILITIES,
      isLoading,
      saveDealerType,
      saveBusinessProfile,
      completeRegistration,
      resetRegistration,
      hydrateDealerTypeFromServer,
    }),
    [
      dealerType,
      businessProfile,
      registrationCompleted,
      capabilities,
      isLoading,
      saveDealerType,
      saveBusinessProfile,
      completeRegistration,
      resetRegistration,
      hydrateDealerTypeFromServer,
    ],
  );

  return <DealerContext.Provider value={value}>{children}</DealerContext.Provider>;
}

export function useDealer(): DealerContextValue {
  const ctx = useContext(DealerContext);
  if (!ctx) {
    throw new Error('useDealer must be used inside DealerProvider');
  }
  return ctx;
}
