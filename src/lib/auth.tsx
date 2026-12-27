import type { Session } from '@supabase/supabase-js';
import * as QueryParams from 'expo-auth-session/build/QueryParams';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';

import { supabase } from './supabase';

export type Profile = {
  id: string;
  first_name: string;
  last_name: string;
  date_of_birth: string; // YYYY-MM-DD
  country_code: string;
  nickname: string;
  favorite_movie_id: number | null;
  onboarded: boolean;
};

type AuthState = {
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  genres: number[];
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState>({
  ready: false,
  session: null,
  profile: null,
  genres: [],
  refresh: async () => {},
});

export const useAuth = () => useContext(AuthContext);

// Sign-in links (email confirmation, password reset, OAuth) come back to the app as deep links
// carrying the session tokens.
export async function createSessionFromUrl(url: string) {
  const { params, errorCode } = QueryParams.getQueryParams(url);
  if (errorCode) throw new Error(params.error_description ?? errorCode);
  const { access_token, refresh_token } = params;
  if (!access_token || !refresh_token) return null;
  const { data, error } = await supabase.auth.setSession({ access_token, refresh_token });
  if (error) throw error;
  return data.session;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [genres, setGenres] = useState<number[]>([]);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) {
      setProfile(null);
      setGenres([]);
      return;
    }
    const [{ data: p }, { data: g }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', s.user.id).maybeSingle(),
      supabase.from('user_genres').select('genre_id').eq('user_id', s.user.id),
    ]);
    setProfile((p as Profile | null) ?? null);
    setGenres((g ?? []).map((r) => r.genre_id as number));
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadProfile(data.session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      // Don't await inside the callback (supabase-js recommends deferring further calls).
      setTimeout(() => {
        loadProfile(s);
        if (event === 'PASSWORD_RECOVERY') router.push('/profile/password');
      }, 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  // Handle sign-in links that open the app.
  const url = Linking.useLinkingURL();
  useEffect(() => {
    if (url && /access_token=|error_description=/.test(url)) createSessionFromUrl(url).catch(() => {});
  }, [url]);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    setSession(data.session);
    await loadProfile(data.session);
  }, [loadProfile]);

  return <AuthContext.Provider value={{ ready, session, profile, genres, refresh }}>{children}</AuthContext.Provider>;
}

export const ageFrom = (dob: string) => {
  const d = new Date(dob + 'T00:00:00');
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) age--;
  return age;
};
