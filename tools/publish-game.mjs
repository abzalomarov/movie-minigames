#!/usr/bin/env node
// Publishes (or updates) a minigame. This is the only step needed to add a game: no app release
// and no other change to the system.
//
//   node tools/publish-game.mjs games/bulletproof/game.json            upload and go live
//   node tools/publish-game.mjs games/bulletproof/game.json --dry-run  show what would happen
//
// What it does:
//   1. Collects the game's files (manifest "source" + "include") and hashes them.
//   2. Uploads them to the public "games" bucket at games/<slug>/<hash>/. A new hash means a new folder,
//      so players never get a half-updated game and old sessions keep working.
//   3. Fetches the related movie from TMDB and caches it in public.movies.
//   4. Inserts or updates the row in public.games. The app shows it on next refresh.
//
// Needs tools/.env (see tools/.env.example): SUPABASE_URL, SUPABASE_SECRET_KEY, TMDB_READ_TOKEN.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const HERE = dirname(fileURLToPath(import.meta.url));
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm',
};
const AGE_RATINGS = [4, 9, 13, 16, 18];
const ORIENTATIONS = ['any', 'portrait', 'landscape'];

function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

function loadEnv(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

function validate(m) {
  const problems = [];
  if (!/^[a-z0-9-]{2,48}$/.test(m.slug ?? '')) problems.push('slug: 2-48 chars, lowercase letters, digits, dashes');
  if (!m.name || m.name.length > 40) problems.push('name: required, up to 40 chars');
  if (!Number.isInteger(m.movieTmdbId)) problems.push('movieTmdbId: the TMDB id of the related movie');
  if (!AGE_RATINGS.includes(m.ageRating)) problems.push(`ageRating: one of ${AGE_RATINGS.join(', ')}`);
  if (m.orientation && !ORIENTATIONS.includes(m.orientation)) problems.push(`orientation: one of ${ORIENTATIONS.join(', ')}`);
  if (!m.icon) problems.push('icon: path to a square PNG, 512×512 or larger');
  if (!m.source) problems.push('source: folder containing the game');
  if (!Array.isArray(m.include) || !m.include.length) problems.push('include: files/folders to upload, e.g. ["index.html", "js/"]');
  if (m.genres && !(Array.isArray(m.genres) && m.genres.every(Number.isInteger))) problems.push('genres: array of TMDB genre ids');
  if (problems.length) fail(`Invalid manifest:\n  - ${problems.join('\n  - ')}`);
}

async function main() {
  const args = process.argv.slice(2);
  const manifestPath = args.find((a) => !a.startsWith('--'));
  const dryRun = args.includes('--dry-run');
  if (!manifestPath) fail('Usage: node tools/publish-game.mjs <path/to/game.json> [--dry-run]');

  loadEnv(join(HERE, '.env'));
  const manifestFile = resolve(manifestPath);
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  validate(manifest);
  const base = dirname(manifestFile);
  const source = resolve(base, manifest.source);
  const entry = manifest.entry ?? 'index.html';
  const iconFile = resolve(base, manifest.icon);
  if (!existsSync(source)) fail(`source folder not found: ${source}`);
  if (!existsSync(iconFile)) fail(`icon not found: ${iconFile}`);

  // 1. Collect the files.
  const files = [];
  for (const inc of manifest.include) {
    const p = resolve(source, inc);
    if (!existsSync(p)) fail(`include not found: ${inc}`);
    for (const f of statSync(p).isDirectory() ? walk(p) : [p]) {
      const rel = relative(source, f).split(sep).join('/');
      if (!MIME[extname(f).toLowerCase()]) fail(`unsupported file type: ${rel}`);
      files.push({ abs: f, rel });
    }
  }
  files.sort((a, b) => a.rel.localeCompare(b.rel));
  if (!files.some((f) => f.rel === entry)) fail(`entry file "${entry}" is not among the included files`);

  const hash = createHash('sha256');
  for (const f of files) hash.update(f.rel).update(readFileSync(f.abs));
  hash.update(readFileSync(iconFile));
  const contentHash = hash.digest('hex').slice(0, 12);
  const folder = `${manifest.slug}/${contentHash}`;
  const total = files.reduce((n, f) => n + statSync(f.abs).size, 0);

  console.log(`\n${manifest.name} (${manifest.slug}) → games/${folder}/`);
  console.log(`  ${files.length} files, ${(total / 1024).toFixed(0)} KB, entry ${entry}, age ${manifest.ageRating}+`);
  for (const f of files) console.log(`    ${f.rel}`);
  if (dryRun) {
    console.log('\nDry run: nothing uploaded.\n');
    return;
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) fail('Set SUPABASE_URL and SUPABASE_SECRET_KEY in tools/.env');
  if (!process.env.TMDB_READ_TOKEN) fail('Set TMDB_READ_TOKEN in tools/.env');
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const bucket = supabase.storage.from('games');

  // 2. Upload. Hashed folders never change, so they can be cached forever.
  for (const f of files) {
    const { error } = await bucket.upload(`${folder}/${f.rel}`, readFileSync(f.abs), {
      contentType: MIME[extname(f.abs).toLowerCase()], cacheControl: '31536000', upsert: true,
    });
    if (error) fail(`upload ${f.rel}: ${error.message}`);
    process.stdout.write('.');
  }
  const iconPath = `${manifest.slug}/icon-${contentHash}${extname(iconFile)}`;
  const { error: iconErr } = await bucket.upload(iconPath, readFileSync(iconFile), {
    contentType: MIME[extname(iconFile).toLowerCase()], cacheControl: '31536000', upsert: true,
  });
  if (iconErr) fail(`upload icon: ${iconErr.message}`);
  console.log(' uploaded');

  // 3. Cache the related movie from TMDB.
  const res = await fetch(`https://api.themoviedb.org/3/movie/${manifest.movieTmdbId}?language=en-US`, {
    headers: { Authorization: `Bearer ${process.env.TMDB_READ_TOKEN}`, Accept: 'application/json' },
  });
  if (!res.ok) fail(`TMDB movie ${manifest.movieTmdbId}: HTTP ${res.status}`);
  const movie = await res.json();
  const { error: movieErr } = await supabase.from('movies').upsert({
    tmdb_id: movie.id,
    title: movie.title,
    poster_path: movie.poster_path,
    genre_ids: movie.genres.map((g) => g.id),
    tmdb_popularity: movie.popularity ?? 0,
    release_year: movie.release_date ? Number(movie.release_date.slice(0, 4)) : null,
    updated_at: new Date().toISOString(),
  });
  if (movieErr) fail(`movies upsert: ${movieErr.message}`);

  // 4. Register the game.
  const publicUrl = (p) => bucket.getPublicUrl(p).data.publicUrl;
  const { error: gameErr } = await supabase.from('games').upsert({
    slug: manifest.slug,
    name: manifest.name,
    description: manifest.description ?? null,
    movie_id: movie.id,
    genre_ids: manifest.genres ?? [],
    icon_url: publicUrl(iconPath),
    bundle_url: publicUrl(`${folder}/`),
    entry_file: entry,
    version: `${manifest.version ?? '1.0.0'}+${contentHash}`,
    age_rating: manifest.ageRating,
    orientation: manifest.orientation ?? 'any',
    published: manifest.published ?? true,
  }, { onConflict: 'slug' });
  if (gameErr) fail(`games upsert: ${gameErr.message}`);

  console.log(`✔ Live: "${manifest.name}" (related movie: ${movie.title}). Pull to refresh in the app to see it.\n`);
}

main().catch((e) => fail(e.message ?? String(e)));
