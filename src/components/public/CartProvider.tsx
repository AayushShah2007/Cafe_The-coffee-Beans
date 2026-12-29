'use client';

import {createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore} from 'react';
import {
  addToCart,
  clearCart,
  getServerSnapshot,
  getSnapshot,
  removeLine,
  setLineQuantity,
  subscribe,
  syncCartWithMenu as syncStoreWithMenu,
  type CartLineInput,
  type CartSnapshot,
} from '@/lib/cart-store';
import type {MenuItem} from '@/lib/types';

interface CartContextValue extends CartSnapshot {
  addItem: (input: CartLineInput) => void;
  setQty: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  syncWithMenu: (menu: MenuItem[]) => void;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({children}: {children: React.ReactNode}) {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [isOpen, setIsOpen] = useState(false);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);
  const syncWithMenu = useCallback((menu: MenuItem[]) => syncStoreWithMenu(menu), []);

  const value = useMemo<CartContextValue>(
    () => ({
      ...snapshot,
      addItem: addToCart,
      setQty: setLineQuantity,
      remove: removeLine,
      clear: clearCart,
      syncWithMenu,
      isOpen,
      openCart,
      closeCart,
    }),
    [snapshot, syncWithMenu, isOpen, openCart, closeCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
