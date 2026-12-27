// TMDB proxy. It keeps the TMDB key on the server, allows only the few endpoints the app
// needs, and trims the responses. Signed-in users only (Supabase checks the JWT before this runs).
//
//   GET /tmdb/search?query=matrix   movie search
//   GET /tmdb/movie/603             one movie
//   GET /tmdb/related/603           ids of recommended + similar movies
//
// Secret: TMDB_READ_TOKEN (the "API Read Access Token" from your TMDB account settings).

const TMDB = 'https://api.themoviedb.org/3';
const TOKEN = Deno.env.get('TMDB_READ_TOKEN') ?? '';

type TmdbMovie = {
  id: number;
  title: string;
  poster_path: string | null;
  release_date?: string;
  genre_ids?: number[];
  genres?: { id: number }[];
  popularity?: number;
};

const slim = (m: TmdbMovie) => ({
  id: m.id,
  title: m.title,
  poster_path: m.poster_path,
  release_year: m.release_date ? Number(m.release_date.slice(0, 4)) || null : null,
  genre_ids: m.genre_ids ?? m.genres?.map((g) => g.id) ?? [],
});

async function tmdb(path: string, params: Record<string, string> = {}) {
  const url = new URL(TMDB + path);
  for (const [k, v] of Object.entries({ language: 'en-US', include_adult: 'false', ...params })) url.searchParams.set(k, v);
  const res = await fetch(url, { headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/json' } });
  if (!res.ok) throw new Response(JSON.stringify({ error: `TMDB ${res.status}` }), { status: res.status === 404 ? 404 : 502 });
  return res.json();
}

const json = (body: unknown, maxAge = 3600) =>
  new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': `private, max-age=${maxAge}` },
  });

Deno.serve(async (req) => {
  if (req.method !== 'GET') return new Response('Method not allowed', { status: 405 });
  if (!TOKEN) return new Response(JSON.stringify({ error: 'TMDB_READ_TOKEN is not set' }), { status: 500 });

  // The path arrives as /tmdb/<route>/<arg>.
  const url = new URL(req.url);
  const [, , route, arg] = url.pathname.split('/');
  const id = Number(arg);

  try {
    if (route === 'search') {
      const query = (url.searchParams.get('query') ?? '').trim().slice(0, 100);
      if (query.length < 2) return json({ results: [] });
      const data = await tmdb('/search/movie', { query, page: '1' });
      return json({ results: (data.results as TmdbMovie[]).slice(0, 20).map(slim) }, 600);
    }
    if (route === 'movie' && Number.isInteger(id) && id > 0) {
      return json(slim(await tmdb(`/movie/${id}`)), 86400);
    }
    if (route === 'related' && Number.isInteger(id) && id > 0) {
      const [rec, sim] = await Promise.all([tmdb(`/movie/${id}/recommendations`), tmdb(`/movie/${id}/similar`)]);
      const ids = [...new Set([...rec.results, ...sim.results].map((m: TmdbMovie) => m.id))].slice(0, 60);
      return json({ ids }, 86400);
    }
    return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response(JSON.stringify({ error: 'TMDB request failed' }), { status: 502 });
  }
});
