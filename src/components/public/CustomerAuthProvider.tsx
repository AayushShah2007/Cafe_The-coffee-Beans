'use client';

import {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import type {User} from '@supabase/supabase-js';
import {createClient, isSupabaseConfigured} from '@/lib/supabase/client';

export interface CustomerUser {
  id: string;
  email: string | null;
  name: string;
}

interface CustomerAuthValue {
  user: CustomerUser | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const CustomerAuthContext = createContext<CustomerAuthValue | null>(null);

function toCustomer(user: User | null): CustomerUser | null {
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const fullName = typeof meta.full_name === 'string' ? meta.full_name : typeof meta.name === 'string' ? meta.name : '';
  const email = user.email ?? null;
  return {
    id: user.id,
    email,
    name: fullName.trim() || (email ? email.split('@')[0] : 'Account'),
  };
}

export function CustomerAuthProvider({children}: {children: React.ReactNode}) {
  const [user, setUser] = useState<CustomerUser | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured());

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    let active = true;
    supabase.auth
      .getUser()
      .then(({data}) => {
        if (!active) return;
        setUser(toCustomer(data.user ?? null));
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    const {data: listener} = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(toCustomer(session?.user ?? null));
      setLoading(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    const supabase = createClient();
    if (supabase) await supabase.auth.signOut();
    setUser(null);
  }, []);

  const value = useMemo<CustomerAuthValue>(() => ({user, loading, signOut}), [user, loading, signOut]);

  return <CustomerAuthContext.Provider value={value}>{children}</CustomerAuthContext.Provider>;
}

export function useCustomer() {
  const ctx = useContext(CustomerAuthContext);
  if (!ctx) throw new Error('useCustomer must be used inside CustomerAuthProvider');
  return ctx;
}
