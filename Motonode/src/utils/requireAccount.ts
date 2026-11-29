import { Alert } from 'react-native';

import type { AuthUser } from '../types/auth';

export function isGuestUser(user: AuthUser | null | undefined): boolean {
  return !user || Boolean(user.isGuest);
}

/** Returns true when the user has a real account. Otherwise prompts Sign in and logs the guest out. */
export function requireAccount(
  user: AuthUser | null | undefined,
  logout: () => Promise<void> | void,
  actionLabel = 'continue',
): boolean {
  if (user && !user.isGuest) {
    return true;
  }

  Alert.alert(
    'Sign in required',
    `Please sign in to ${actionLabel}.`,
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign In',
        onPress: () => {
          void logout();
        },
      },
    ],
  );
  return false;
}
