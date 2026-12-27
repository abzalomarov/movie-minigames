-- Movie Minigames: initial schema.
--
-- Answers to the open planning questions, as implemented here:
--   * Popularity = number of real plays (at least 10 s long) in the last 30 days. Ties are broken by
--     all-time plays, then by TMDB's own popularity score for the related movie.
--   * Relevance  = how many genres a game (or movie) shares with the genres the user picked at sign-up.
--   * Ranking    = for each game, players are ranked by best score if the game reports scores,
--                  otherwise by total time played. The profile shows the user's rank in each of their top 10 games.
--   * Games are self-contained HTML5 bundles in the public "games" storage bucket, plus one row in
--     public.games. Publishing a game needs no other change to the system (see tools/publish-game.mjs).

-- ---------------------------------------------------------------- tables

create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  first_name     text not null check (char_length(first_name) between 1 and 60),
  last_name      text not null check (char_length(last_name) between 1 and 60),
  date_of_birth  date not null check (date_of_birth > date '1900-01-01' and date_of_birth <= current_date),
  country_code   char(2) not null,
  nickname       text not null check (nickname ~ '^[A-Za-z0-9_.-]{3,24}$'),
  favorite_movie_id integer,
  onboarded      boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create unique index profiles_nickname_lower_idx on public.profiles (lower(nickname));

create table public.user_genres (
  user_id  uuid not null references public.profiles (id) on delete cascade,
  genre_id integer not null,
  primary key (user_id, genre_id)
);

-- Cached TMDB data for movies that have at least one game. Filled in by the publish tool.
create table public.movies (
  tmdb_id         integer primary key,
  title           text not null,
  poster_path     text,
  genre_ids       integer[] not null default '{}',
  tmdb_popularity real not null default 0,
  release_year    integer,
  updated_at      timestamptz not null default now()
);

create table public.games (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]{2,48}$'),
  name        text not null,
  description text,
  movie_id    integer not null references public.movies (tmdb_id),
  genre_ids   integer[] not null default '{}',
  icon_url    text not null,
  bundle_url  text not null,          -- folder holding the game files, ending in "/"
  entry_file  text not null default 'index.html',
  version     text not null,
  age_rating  integer not null default 4 check (age_rating in (4, 9, 13, 16, 18)),
  orientation text not null default 'any' check (orientation in ('any', 'portrait', 'landscape')),
  published   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index games_movie_idx on public.games (movie_id);

create table public.play_sessions (
  id               bigint generated always as identity primary key,
  user_id          uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  game_id          uuid not null references public.games (id) on delete cascade,
  started_at       timestamptz not null default now(),
  finished         boolean not null default false,
  duration_seconds integer not null default 0 check (duration_seconds between 0 and 86400),
  score            numeric
);
create index play_sessions_game_idx on public.play_sessions (game_id, started_at);
create index play_sessions_user_idx on public.play_sessions (user_id, game_id);

-- Content reports (App Store guideline 4.7.1 requires a way to report content).
create table public.game_reports (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  game_id    uuid not null references public.games (id) on delete cascade,
  reason     text not null check (char_length(reason) between 3 and 1000),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- row level security

alter table public.profiles      enable row level security;
alter table public.user_genres   enable row level security;
alter table public.movies        enable row level security;
alter table public.games         enable row level security;
alter table public.play_sessions enable row level security;
alter table public.game_reports  enable row level security;

create policy "own profile: read"   on public.profiles for select using (id = auth.uid());
create policy "own profile: create" on public.profiles for insert with check (id = auth.uid());
create policy "own profile: update" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy "own genres: read"   on public.user_genres for select using (user_id = auth.uid());
create policy "own genres: add"    on public.user_genres for insert with check (user_id = auth.uid());
create policy "own genres: remove" on public.user_genres for delete using (user_id = auth.uid());

create policy "catalog: read movies" on public.movies for select to authenticated using (true);
create policy "catalog: read games"  on public.games  for select to authenticated using (published);

-- Play sessions are only written through start_play / finish_play, and users read only their own.
create policy "own sessions: read" on public.play_sessions for select using (user_id = auth.uid());

create policy "reports: create" on public.game_reports for insert with check (user_id = auth.uid());

-- ---------------------------------------------------------------- helpers

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger games_touch    before update on public.games    for each row execute function public.touch_updated_at();

-- The signed-in user's age in whole years (null if they have no profile yet).
create or replace function public.my_age() returns integer
language sql stable security definer set search_path = public as $$
  select extract(year from age(current_date, date_of_birth))::int from profiles where id = auth.uid()
$$;

create or replace function public.my_genres() returns integer[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(genre_id), '{}') from user_genres where user_id = auth.uid()
$$;

create or replace function public.genre_overlap(a integer[], b integer[]) returns integer
language sql immutable as $$
  select count(*)::int from (select unnest(a) intersect select unnest(b)) s
$$;

-- Play counts per game. Only sessions of 10 seconds or more count as a "play".
create or replace view public.game_play_stats with (security_invoker = false) as
  select g.id as game_id,
         count(s.id) filter (where s.duration_seconds >= 10 and s.started_at > now() - interval '30 days')::int as plays_30d,
         count(s.id) filter (where s.duration_seconds >= 10)::int as plays_total
  from public.games g
  left join public.play_sessions s on s.game_id = g.id
  group by g.id;
revoke all on public.game_play_stats from anon, authenticated;

-- ---------------------------------------------------------------- catalog

-- Games list. p_sort is 'popularity' or 'relevance'; p_movie_id optionally limits it to one movie.
-- "locked" is true when the game's age rating is above the user's declared age (guideline 4.7.5).
create or replace function public.catalog_games(p_sort text default 'popularity', p_movie_id integer default null)
returns table (
  id uuid, slug text, name text, description text, icon_url text, bundle_url text, entry_file text,
  version text, age_rating integer, orientation text,
  movie_id integer, movie_title text, movie_poster_path text,
  plays_30d integer, relevance integer, locked boolean
)
language sql stable security definer set search_path = public as $$
  with me as (select my_genres() as genres, coalesce(my_age(), 0) as age)
  select g.id, g.slug, g.name, g.description, g.icon_url, g.bundle_url, g.entry_file,
         g.version, g.age_rating, g.orientation,
         m.tmdb_id, m.title, m.poster_path,
         st.plays_30d,
         genre_overlap(g.genre_ids || m.genre_ids, me.genres) as relevance,
         g.age_rating > me.age as locked
  from games g
  join movies m on m.tmdb_id = g.movie_id
  join game_play_stats st on st.game_id = g.id
  cross join me
  where g.published and auth.uid() is not null
    and (p_movie_id is null or g.movie_id = p_movie_id)
  order by
    case when p_sort = 'relevance' then genre_overlap(g.genre_ids || m.genre_ids, me.genres) end desc nulls last,
    st.plays_30d desc, st.plays_total desc, m.tmdb_popularity desc, g.name
$$;

-- Movies that have at least one published game, with their game counts.
create or replace function public.catalog_movies(p_sort text default 'popularity')
returns table (tmdb_id integer, title text, poster_path text, release_year integer,
               game_count integer, plays_30d integer, relevance integer)
language sql stable security definer set search_path = public as $$
  with me as (select my_genres() as genres),
  per_movie as (
    select g.movie_id, count(*)::int as game_count, sum(st.plays_30d)::int as plays_30d, sum(st.plays_total)::int as plays_total
    from games g join game_play_stats st on st.game_id = g.id
    where g.published
    group by g.movie_id
  )
  select m.tmdb_id, m.title, m.poster_path, m.release_year, pm.game_count, pm.plays_30d,
         genre_overlap(m.genre_ids, me.genres) as relevance
  from movies m
  join per_movie pm on pm.movie_id = m.tmdb_id
  cross join me
  where auth.uid() is not null
  order by
    case when p_sort = 'relevance' then genre_overlap(m.genre_ids, me.genres) end desc nulls last,
    pm.plays_30d desc, pm.plays_total desc, m.tmdb_popularity desc, m.title
$$;

-- Onboarding: games for the user's favourite movie, then for similar movies, then for movies sharing its genres.
-- p_related holds TMDB recommendations and "similar" ids for the favourite movie (fetched through the tmdb function).
create or replace function public.proposed_games(p_movie_id integer, p_related integer[], p_genres integer[])
returns table (
  id uuid, slug text, name text, icon_url text, movie_id integer, movie_title text,
  age_rating integer, locked boolean, reason text
)
language sql stable security definer set search_path = public as $$
  with me as (select coalesce(my_age(), 0) as age),
  scored as (
    select g.*, m.title as movie_title,
           case when g.movie_id = p_movie_id then 3
                when g.movie_id = any (p_related) then 2
                when genre_overlap(m.genre_ids, p_genres) >= 2 then 1
                else 0 end as tier,
           genre_overlap(g.genre_ids || m.genre_ids, p_genres) as overlap
    from games g join movies m on m.tmdb_id = g.movie_id
    where g.published
  )
  select s.id, s.slug, s.name, s.icon_url, s.movie_id, s.movie_title, s.age_rating, s.age_rating > me.age,
         case s.tier when 3 then 'favorite' when 2 then 'similar' else 'genre' end
  from scored s cross join me
  where s.tier > 0 and auth.uid() is not null
  order by s.tier desc, s.overlap desc, s.name
  limit 12
$$;

-- ---------------------------------------------------------------- play tracking

create or replace function public.start_play(p_game_id uuid) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists (select 1 from games where id = p_game_id and published and age_rating > coalesce(my_age(), 0)) then
    raise exception 'age restricted';
  end if;
  insert into play_sessions (user_id, game_id) values (auth.uid(), p_game_id) returning id into v_id;
  return v_id;
end $$;

-- Closes a session. The duration is capped at the real time since start_play, so play time can't be inflated.
create or replace function public.finish_play(p_session_id bigint, p_seconds integer, p_score numeric default null)
returns void
language sql security definer set search_path = public as $$
  update play_sessions
     set finished = true,
         duration_seconds = least(greatest(p_seconds, 0),
                                  extract(epoch from now() - started_at)::int + 5, 86400),
         score = p_score
   where id = p_session_id and user_id = auth.uid() and not finished
$$;

-- ---------------------------------------------------------------- profile ranking

-- The user's 10 most-played games, with their rank among all players of each game.
create or replace function public.my_top_games()
returns table (
  game_id uuid, slug text, name text, icon_url text, movie_title text,
  my_seconds integer, my_sessions integer, best_score numeric,
  my_rank integer, players integer, ranked_by text
)
language sql stable security definer set search_path = public as $$
  with per_player as (
    select s.game_id, s.user_id,
           sum(s.duration_seconds)::int as seconds,
           count(*)::int as sessions,
           max(s.score) as best
    from play_sessions s
    where s.finished
    group by s.game_id, s.user_id
  ),
  ranked as (
    select p.*,
           bool_or(p.best is not null) over (partition by p.game_id) as has_scores,
           count(*) over (partition by p.game_id)::int as players
    from per_player p
  ),
  ranked2 as (
    select r.*,
           (case when r.has_scores
                 then rank() over (partition by r.game_id order by r.best desc nulls last)
                 else rank() over (partition by r.game_id order by r.seconds desc) end)::int as rnk
    from ranked r
  )
  select r.game_id, g.slug, g.name, g.icon_url, m.title,
         r.seconds, r.sessions, r.best, r.rnk, r.players,
         case when r.has_scores then 'score' else 'time' end
  from ranked2 r
  join games g on g.id = r.game_id
  join movies m on m.tmdb_id = g.movie_id
  where r.user_id = auth.uid()
  order by r.seconds desc
  limit 10
$$;

-- ---------------------------------------------------------------- account deletion

-- App Store guideline 5.1.1(v): apps that let people create an account must let them delete it in the app.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ---------------------------------------------------------------- permissions

revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.catalog_games(text, integer), public.catalog_movies(text),
  public.proposed_games(integer, integer[], integer[]),
  public.start_play(uuid), public.finish_play(bigint, integer, numeric),
  public.my_top_games(), public.delete_my_account()
to authenticated;

-- ---------------------------------------------------------------- storage

-- Public bucket holding the game bundles and icons. Only the publish tool (service role) writes to it.
insert into storage.buckets (id, name, public) values ('games', 'games', true)
on conflict (id) do nothing;
