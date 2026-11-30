import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { IProduct } from '@app-types/product';
import { useAuth } from '@context/AuthContext';
import { useMobileVerificationGate } from '@context/MobileVerificationContext';
import { getProductId } from '@utils/displayMappers';
import { getJSON, setJSON, StorageKeys } from '@storage/index';
import { requireAccount } from '@utils/requireAccount';

export interface CartItem {
  product: IProduct;
  quantity: number;
  /** Helmets / riding gear are bought in a size (and optionally a colour). */
  size?: string;
  color?: string;
}

/** One cart line per product + size, so M and L of the same helmet are separate lines. */
export function cartLineKey(item: Pick<CartItem, 'product' | 'size'>): string {
  const id = getProductId(item.product);
  return item.size ? `${id}::${item.size}` : id;
}

/** Products listed with sizes can only be added once a size is chosen. */
export function productNeedsSize(product: IProduct): boolean {
  return Boolean(product.sizeStock?.length);
}

interface CartContextValue {
  items: CartItem[];
  count: number;
  total: number;
  addItem: (product: IProduct, options?: { size?: string; color?: string; quantity?: number }) => void;
  /** Takes a cart line key (see cartLineKey). */
  removeItem: (lineKey: string) => void;
  /** Takes a cart line key (see cartLineKey). */
  updateQuantity: (lineKey: string, quantity: number) => void;
  clearCart: () => void;
  isInCart: (productId: string) => boolean;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const { user, logout } = useAuth();
  const { runWithMobileCheck } = useMobileVerificationGate();

  // Reload when the account changes (logout clears the saved cart), so carts never carry over.
  useEffect(() => {
    let cancelled = false;
    getJSON<CartItem[]>(StorageKeys.CART).then(data => {
      if (!cancelled) setItems(data ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const persist = useCallback((updated: CartItem[]) => {
    setItems(updated);
    void setJSON(StorageKeys.CART, updated);
  }, []);

  const addItem = useCallback(
    (product: IProduct, options?: { size?: string; color?: string; quantity?: number }) => {
      if (!requireAccount(user, logout, 'add items to your cart')) {
        return;
      }
      if (productNeedsSize(product) && !options?.size) {
        return;
      }
      void runWithMobileCheck(() => {
        const line = { product, size: options?.size, color: options?.color };
        const key = cartLineKey(line);
        const qty = Math.max(1, options?.quantity ?? 1);
        setItems(prev => {
          const existing = prev.find(i => cartLineKey(i) === key);
          const updated = existing
            ? prev.map(i =>
                cartLineKey(i) === key
                  ? { ...i, quantity: options?.quantity ? qty : i.quantity + 1, color: line.color ?? i.color }
                  : i,
              )
            : [...prev, { ...line, quantity: qty }];
          void setJSON(StorageKeys.CART, updated);
          return updated;
        });
      });
    },
    [logout, runWithMobileCheck, user],
  );

  const removeItem = useCallback((lineKey: string) => {
    setItems(prev => {
      const updated = prev.filter(i => cartLineKey(i) !== lineKey);
      void setJSON(StorageKeys.CART, updated);
      return updated;
    });
  }, []);

  const updateQuantity = useCallback((lineKey: string, quantity: number) => {
    setItems(prev => {
      const updated =
        quantity <= 0
          ? prev.filter(i => cartLineKey(i) !== lineKey)
          : prev.map(i =>
              cartLineKey(i) === lineKey ? { ...i, quantity } : i,
            );
      void setJSON(StorageKeys.CART, updated);
      return updated;
    });
  }, []);

  const clearCart = useCallback(() => {
    persist([]);
  }, [persist]);

  const isInCart = useCallback(
    (productId: string) => items.some(i => getProductId(i.product) === productId),
    [items],
  );

  const count = items.reduce((sum, i) => sum + i.quantity, 0);
  const total = items.reduce((sum, i) => sum + i.product.price * i.quantity, 0);

  const value = useMemo(
    () => ({
      items,
      count,
      total,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      isInCart,
    }),
    [items, count, total, addItem, removeItem, updateQuantity, clearCart, isInCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
