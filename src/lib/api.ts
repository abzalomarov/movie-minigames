import { SUPABASE_KEY, SUPABASE_URL, supabase } from './supabase';

export type SortMode = 'popularity' | 'relevance';

export type CatalogGame = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  icon_url: string;
  bundle_url: string;
  entry_file: string;
  version: string;
  age_rating: number;
  orientation: 'any' | 'portrait' | 'landscape';
  movie_id: number;
  movie_title: string;
  movie_poster_path: string | null;
  plays_30d: number;
  relevance: number;
  locked: boolean;
};

export type CatalogMovie = {
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  release_year: number | null;
  game_count: number;
  plays_30d: number;
  relevance: number;
};

export type ProposedGame = {
  id: string;
  slug: string;
  name: string;
  icon_url: string;
  movie_id: number;
  movie_title: string;
  age_rating: number;
  locked: boolean;
  reason: 'favorite' | 'similar' | 'genre';
};

export type TopGame = {
  game_id: string;
  slug: string;
  name: string;
  icon_url: string;
  movie_title: string;
  my_seconds: number;
  my_sessions: number;
  best_score: number | null;
  my_rank: number;
  players: number;
  ranked_by: 'score' | 'time';
};

export type TmdbMovie = {
  id: number;
  title: string;
  poster_path: string | null;
  release_year: number | null;
  genre_ids: number[];
};

function unwrap<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data as T;
}

export const getGames = async (sort: SortMode, movieId?: number) =>
  unwrap(await supabase.rpc('catalog_games', { p_sort: sort, p_movie_id: movieId ?? null })) as CatalogGame[];

export const getGame = async (slug: string) => {
  // The catalog rows carry the age lock and movie title, so look the game up through it.
  const games = await getGames('popularity');
  return games.find((g) => g.slug === slug) ?? null;
};

export const getMovies = async (sort: SortMode) =>
  unwrap(await supabase.rpc('catalog_movies', { p_sort: sort })) as CatalogMovie[];

export const getProposedGames = async (movieId: number, related: number[], genres: number[]) =>
  unwrap(await supabase.rpc('proposed_games', { p_movie_id: movieId, p_related: related, p_genres: genres })) as ProposedGame[];

export const getTopGames = async () => unwrap(await supabase.rpc('my_top_games')) as TopGame[];

export const startPlay = async (gameId: string) =>
  unwrap(await supabase.rpc('start_play', { p_game_id: gameId })) as number;

export const finishPlay = async (sessionId: number, seconds: number, score: number | null) =>
  unwrap(await supabase.rpc('finish_play', { p_session_id: sessionId, p_seconds: Math.round(seconds), p_score: score }));

export const reportGame = async (gameId: string, reason: string) =>
  unwrap(await supabase.from('game_reports').insert({ game_id: gameId, reason }));

export const deleteMyAccount = async () => unwrap(await supabase.rpc('delete_my_account'));

// ---------- TMDB, through the "tmdb" edge function (the TMDB key stays on the server)

async function tmdb<T>(path: string): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const res = await fetch(`${SUPABASE_URL}/functions/v1/tmdb/${path}`, {
    headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}`, apikey: SUPABASE_KEY },
  });
  if (!res.ok) throw new Error(`Movie search failed (${res.status})`);
  return res.json();
}

export const searchMovies = async (query: string) =>
  (await tmdb<{ results: TmdbMovie[] }>(`search?query=${encodeURIComponent(query)}`)).results;

export const getTmdbMovie = (id: number) => tmdb<TmdbMovie>(`movie/${id}`);

export const getRelatedMovieIds = async (id: number) => (await tmdb<{ ids: number[] }>(`related/${id}`)).ids;

export const posterUrl = (path: string | null, size: 'w92' | 'w185' | 'w342' = 'w185') =>
  path ? `https://image.tmdb.org/t/p/${size}${path}` : null;
