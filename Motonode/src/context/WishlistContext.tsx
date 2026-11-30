import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { useAuth } from '@context/AuthContext';
import { getJSON, setJSON, StorageKeys } from '@storage/index';
import { requireAccount } from '@utils/requireAccount';

interface WishlistContextValue {
  wishlist: string[];
  toggleWishlist: (id: string) => void;
  isWishlisted: (id: string) => boolean;
}

const WishlistContext = createContext<WishlistContextValue | undefined>(undefined);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const [wishlist, setWishlist] = useState<string[]>([]);

  // Reload when the account changes (logout clears the saved wishlist).
  useEffect(() => {
    let cancelled = false;
    getJSON<string[]>(StorageKeys.WISHLIST).then(data => {
      if (!cancelled) setWishlist(data ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const toggleWishlist = useCallback((id: string) => {
    if (!requireAccount(user, logout, 'save items to your wishlist')) {
      return;
    }
    setWishlist(prev => {
      const updated = prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id];
      void setJSON(StorageKeys.WISHLIST, updated);
      return updated;
    });
  }, [logout, user]);

  const isWishlisted = useCallback((id: string) => wishlist.includes(id), [wishlist]);

  const value = useMemo(
    () => ({ wishlist, toggleWishlist, isWishlisted }),
    [wishlist, toggleWishlist, isWishlisted],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist must be used within WishlistProvider');
  }
  return ctx;
}
