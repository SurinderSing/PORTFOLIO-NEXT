'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
} from 'react';
import { User } from '@supabase/supabase-js';
import { Profile } from '@/types/database';
import { authApi } from '@/services/authApi';

export interface ClientAuthState {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  isAdmin: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<ClientAuthState>({
  user: null,
  profile: null,
  loading: true,
  isAdmin: false,
  signOut: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    // Single shared listener; profile fetching is deduplicated inside authApi.
    const unsubscribe = authApi.onAuthStateChange(async (currentUser) => {
      setUser(currentUser);
      const profileData = await authApi.getProfile(currentUser);
      if (!isMounted) return;
      setProfile(profileData);
      setLoading(false);
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const signOut = async () => {
    authApi.clearProfileCache();
    await authApi.signOut();
    setUser(null);
    setProfile(null);
    window.location.reload();
  };

  const value = useMemo<ClientAuthState>(
    () => ({
      user,
      profile,
      loading,
      isAdmin: profile?.role === 'ADMIN',
      signOut,
    }),
    [user, profile, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useClientAuth(): ClientAuthState {
  return useContext(AuthContext);
}

export default useClientAuth;
