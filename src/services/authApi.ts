import { createClient } from '@/utils/supabase/client';
import { User, Session, AuthError } from '@supabase/supabase-js';
import { Profile } from '@/types/database';
import { SITE_URL } from '@/configs/website';

export interface SignUpParams {
  email: string;
  password: string;
  username: string;
  firstName: string;
  lastName: string;
  phone?: string;
}

export interface SignInParams {
  email: string;
  password: string;
}

function getRedirectUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/api/auth/confirm`;
  }
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || SITE_URL;
  return `${baseUrl.replace(/\/$/, '')}/api/auth/confirm`;
}

// Module-level cache so profile data is fetched once per session.
let cachedProfile: { userId: string; profile: Profile | null } | null = null;
let profileFetchPromise: Promise<Profile | null> | null = null;

export const authApi = {
  async signIn(params: SignInParams): Promise<{
    user: User | null;
    session: Session | null;
    error: AuthError | null;
  }> {
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: params.email,
      password: params.password,
    });
    return {
      user: data?.user ?? null,
      session: data?.session ?? null,
      error,
    };
  },

  async signUp(params: SignUpParams): Promise<{
    user: User | null;
    session: Session | null;
    error: AuthError | null;
  }> {
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email: params.email,
      password: params.password,
      phone: params.phone,
      options: {
        data: {
          username: params.username,
          firstName: params.firstName,
          lastName: params.lastName,
        },
        emailRedirectTo: getRedirectUrl(),
      },
    });
    return {
      user: data?.user ?? null,
      session: data?.session ?? null,
      error,
    };
  },

  async signOut(): Promise<{ error: AuthError | null }> {
    const supabase = createClient();
    authApi.clearProfileCache();
    const { error } = await supabase.auth.signOut();
    return { error };
  },

  async getUser(): Promise<{ user: User | null; error: AuthError | null }> {
    const supabase = createClient();
    const { data, error } = await supabase.auth.getUser();
    return { user: data?.user ?? null, error };
  },

  /**
   * Subscribes to Supabase auth state changes.
   * Keeps components independent of the low-level browser client.
   */
  onAuthStateChange(callback: (user: User | null) => void): () => void {
    const supabase = createClient();
    const { data } = supabase.auth.onAuthStateChange((_event, session) =>
      callback(session?.user ?? null)
    );
    return () => data.subscription.unsubscribe();
  },

  /**
   * Loads the signed-in user's profile, deduplicating concurrent requests.
   */
  async getProfile(user: User | null): Promise<Profile | null> {
    if (!user) {
      cachedProfile = null;
      return null;
    }

    if (cachedProfile && cachedProfile.userId === user.id) {
      return cachedProfile.profile;
    }

    if (profileFetchPromise) {
      return profileFetchPromise;
    }

    profileFetchPromise = (async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();

        const loaded = (data as Profile) || null;
        cachedProfile = { userId: user.id, profile: loaded };
        return loaded;
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error('authApi.getProfile error:', err);
        return null;
      } finally {
        profileFetchPromise = null;
      }
    })();

    return profileFetchPromise;
  },

  clearProfileCache(): void {
    cachedProfile = null;
    profileFetchPromise = null;
  },
};

export default authApi;
