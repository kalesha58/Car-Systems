import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  login as loginApi,
  logout as logoutApi,
  signup as signupApi,
  verifyEmailOtp as verifyEmailOtpApi,
} from '@services/auth.service';
import {
  clearFirebaseAuthBridgeState,
  syncFirebaseAuthWithBackend,
} from '@services/firebaseAuthBridge';
import { registerFcmToken, unregisterFcmToken } from '@services/fcmTokenService';
import { markPendingLoginGreeting } from '@services/pushMessagingService';
import { getString, getJSON, remove, setJSON, setString, StorageKeys, USER_SCOPED_KEYS } from '@storage/index';
import { mapServerUserToAuthUser } from '@utils/mapAuthUser';
import auth from '@react-native-firebase/auth';
import type { LoginResult } from '../types/api';
import type { AuthUser, UserRole } from '../types/auth';
import { deferStartupTask } from '@utils/deferStartupTask';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isOnboarded: boolean;
  login: (email: string, password: string) => Promise<LoginResult | null>;
  register: (
    name: string,
    email: string,
    phone: string,
    password: string,
    role?: UserRole,
  ) => Promise<void>;
  /** Verifies the signup email OTP and signs the user in. */
  verifyEmail: (email: string, otp: string) => Promise<LoginResult>;
  loginAsGuest: () => Promise<void>;
  logout: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
  updateUser: (partial: Partial<AuthUser>) => Promise<void>;
  markMobileVerified: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const GUEST_USER: AuthUser = {
  id: 'guest_user',
  name: 'Guest User',
  email: 'guest@motonode.com',
  phone: '',
  role: 'customer',
  location: 'Browsing as Guest',
  isGuest: true,
};

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isOnboarded, setIsOnboarded] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function hydrateAuth() {
      const [storedUser, accessToken, onboarded] = await Promise.all([
        getJSON<AuthUser>(StorageKeys.USER),
        getString(StorageKeys.ACCESS_TOKEN),
        getString(StorageKeys.ONBOARDED),
      ]);

      if (mounted && storedUser && (accessToken || storedUser.isGuest)) {
        setUser(storedUser);
      }
      if (mounted && onboarded === 'true') {
        setIsOnboarded(true);
      }
      if (mounted) {
        setIsLoading(false);
      }
    }

    hydrateAuth();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!user || user.isGuest) {
      clearFirebaseAuthBridgeState();
      auth().signOut().catch(() => {});
      return;
    }

    let cancelled = false;

    // Not needed to draw the first screen — let the home screen load first.
    const cancelDeferred = deferStartupTask(() => {
      void (async () => {
        try {
          await syncFirebaseAuthWithBackend(user.id);
          if (!cancelled) {
            await registerFcmToken(user.id);
          }
        } catch (err) {
          console.error('Firebase auth bridge failed:', err);
        }
      })();
    }, 800);

    return () => {
      cancelled = true;
      cancelDeferred();
    };
  }, [user]);

  const applyLoginResult = useCallback(async (result: LoginResult): Promise<LoginResult> => {
    const authUser = mapServerUserToAuthUser(result.user);

    setUser(authUser);
    await setJSON(StorageKeys.USER, authUser);
    markPendingLoginGreeting();

    return result;
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<LoginResult | null> =>
      applyLoginResult(await loginApi(email, password)),
    [applyLoginResult],
  );

  const verifyEmail = useCallback(
    async (email: string, otp: string): Promise<LoginResult> =>
      applyLoginResult(await verifyEmailOtpApi(email, otp)),
    [applyLoginResult],
  );

  const register = useCallback(
    async (
      name: string,
      email: string,
      phone: string,
      password: string,
      role: UserRole = 'customer',
    ) => {
      await signupApi(
        name,
        email,
        phone,
        password,
        role === 'dealer' ? 'dealer' : 'user',
      );
    },
    [],
  );

  const loginAsGuest = useCallback(async () => {
    setUser(GUEST_USER);
    await setJSON(StorageKeys.USER, GUEST_USER);
  }, []);

  const logout = useCallback(async () => {
    if (user?.isGuest) {
      setUser(null);
      await remove(StorageKeys.USER);
      return;
    }

    if (user?.id) {
      await unregisterFcmToken(user.id).catch(() => {});
    }

    clearFirebaseAuthBridgeState();
    await auth().signOut().catch(() => {});
    await logoutApi();
    // Clear this account's saved data first, so screens that reload on user change start clean.
    await Promise.all(USER_SCOPED_KEYS.map((key) => remove(key)));
    setUser(null);
    await remove(StorageKeys.USER);
  }, [user?.isGuest, user?.id]);

  const completeOnboarding = useCallback(async () => {
    setIsOnboarded(true);
    await setString(StorageKeys.ONBOARDED, 'true');
  }, []);

  const updateUser = useCallback(async (partial: Partial<AuthUser>) => {
    setUser(current => {
      if (!current) {
        return current;
      }
      const next = { ...current, ...partial };
      void setJSON(StorageKeys.USER, next);
      return next;
    });
  }, []);

  const markMobileVerified = useCallback(async () => {
    await updateUser({ mobileVerified: true });
  }, [updateUser]);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      isOnboarded,
      login,
      register,
      verifyEmail,
      loginAsGuest,
      logout,
      completeOnboarding,
      updateUser,
      markMobileVerified,
    }),
    [
      user,
      isLoading,
      isOnboarded,
      login,
      register,
      verifyEmail,
      loginAsGuest,
      logout,
      completeOnboarding,
      updateUser,
      markMobileVerified,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
