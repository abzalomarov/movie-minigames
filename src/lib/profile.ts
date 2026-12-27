import { supabase } from './supabase';

// Replace the user's genres with the given set. Returns an error message, or null.
export async function saveGenres(userId: string, ids: number[]) {
  const { error: delErr } = await supabase.from('user_genres').delete().eq('user_id', userId);
  if (delErr) return delErr.message;
  if (!ids.length) return null;
  const { error } = await supabase.from('user_genres').insert(ids.map((genre_id) => ({ user_id: userId, genre_id })));
  return error?.message ?? null;
}

export async function markOnboarded(userId: string, favoriteMovieId?: number) {
  const patch: Record<string, unknown> = { onboarded: true };
  if (favoriteMovieId) patch.favorite_movie_id = favoriteMovieId;
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
  return error?.message ?? null;
}
