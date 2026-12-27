# Movie Minigames

An iPhone and iPad app with short minigames inspired by movies. Players sign up, pick the genres they like, name a favorite movie, and get matching games. **New games are published to the server and appear in the app without a new App Store release.**

- **App:** Expo SDK 57, React Native and Expo Router, built in the cloud with EAS, so no Mac is needed.
- **Backend:** Supabase, for auth, Postgres, Storage and Edge Functions.
- **Movie data:** TMDB, on the free non-commercial tier.

```
src/app/            screens (Expo Router)
  sign-in, sign-up  email, Google, Apple
  onboarding/       details → genres → favorite movie → proposed games
  index             main page: Minigames/Movies toggle, Popular/For you sort
  movie/[id]        a movie's games
  game/[slug]       the game player (WebView)
  profile/          profile with top-10 rankings, account details, password
  about             disclaimer, TMDB attribution, index of all games
src/components/     shared UI (rows, forms, attribution)
src/lib/            Supabase client, auth, API calls, theme, genres, countries
supabase/
  migrations/       database schema, security rules, catalog and ranking functions
  functions/tmdb/   TMDB proxy (keeps the TMDB key off the device)
tools/
  publish-game.mjs  publish or update a game: the only step to add one
games/
  bulletproof/      first game's manifest and icon (the code stays in ../Matrix bulletproof)
```

---

## 1. One-time setup

You need accounts and keys that only you can create.

### Supabase
1. Create a project at [supabase.com](https://supabase.com). The free tier is fine.
2. Apply the database schema in one of two ways:
   - Paste `supabase/migrations/20261009000000_init.sql` into **SQL Editor** and run it.
   - Or use the CLI: `npx supabase link` then `npx supabase db push`.
3. Deploy the TMDB function and its secret:
   ```sh
   npx supabase functions deploy tmdb
   npx supabase secrets set TMDB_READ_TOKEN=<your TMDB "API Read Access Token">
   ```
4. Under **Authentication → URL Configuration**, add the redirect URL `movieminigames://**`.
5. Copy `.env.example` to `.env` and fill in the project URL and the **publishable** key.

### TMDB
Create a free account at [themoviedb.org](https://www.themoviedb.org), then go to **Settings → API**. Request a developer key (non-commercial) and copy the **API Read Access Token**.

### Sign in with Google
1. In [Google Cloud Console](https://console.cloud.google.com), create an **OAuth client ID** of type *Web application*.
2. Add Supabase's callback URL to its authorized redirect URIs. Supabase shows the exact URL on the Google provider page.
3. In Supabase, go to **Authentication → Providers → Google**. Enable it and paste in the client ID and secret.

### Sign in with Apple
This needs an [Apple Developer](https://developer.apple.com/programs/) membership, which costs $99 a year and is also required to publish.
1. The App ID `com.abzalomarov.movieminigames` needs the *Sign in with Apple* capability. EAS can set this up for you on the first build.
2. In Supabase, go to **Authentication → Providers → Apple**. Enable it and add `com.abzalomarov.movieminigames` under **Client IDs**. Native sign-in uses the identity token, so no secret key is needed.

Change the bundle identifier in `app.json` if you want a different one. It must be unique on the App Store.

---

## 2. Run the app on your iPhone or iPad

The app uses native modules (Apple sign-in, WebView), so it runs as a **development build** rather than in Expo Go.

```sh
npm install
npx eas-cli@latest login
npx eas-cli@latest build --profile development --platform ios   # first time: registers your device
npx expo start                                                   # then open the installed dev build
```

EAS walks you through device registration and signing. No Mac is needed.

---

## 3. Add or update a game (no app release)

Every game is a self-contained HTML5 bundle plus a small `game.json` manifest:

```json
{
  "slug": "bulletproof",
  "name": "Bulletproof",
  "description": "Dodge a hail of bullets in slow motion…",
  "movieTmdbId": 603,
  "genres": [28, 878],
  "ageRating": 13,
  "orientation": "any",
  "icon": "icon.png",
  "source": "../../../Matrix bulletproof",
  "include": ["index.html", "css/", "js/"],
  "entry": "index.html"
}
```

```sh
cp tools/.env.example tools/.env     # fill in SUPABASE_URL, SUPABASE_SECRET_KEY, TMDB_READ_TOKEN
node tools/publish-game.mjs games/bulletproof/game.json --dry-run   # check the file list
node tools/publish-game.mjs games/bulletproof/game.json             # go live
```

The tool takes four steps:
1. **Upload:** it puts the files in the public `games` Storage bucket, in a folder named after a hash of their contents. An update therefore lands in a new folder and never breaks anyone mid-game.
2. **Movie:** it fetches the related movie from TMDB.
3. **Catalog row:** it adds or updates the game's row.
4. **Live:** the app shows the game on its next refresh.

To retire a game, set `"published": false` and publish again.

### Rules for game bundles

The full checklist for new games is in [games/RULES.md](games/RULES.md). In short:

- **No HTML pages beyond the entry file.** Supabase Storage serves `.html` as plain text, so the app downloads the entry HTML and loads it with the bundle folder as its base URL. Scripts, styles and assets load from there normally. Keep everything else to JS, CSS, images, audio and so on, referenced by relative paths.
- **External scripts:** loading them from a CDN works, for example Three.js from jsdelivr.
- **Scores (optional):** a game may call `window.MovieMinigames?.reportScore(number)`. Rankings then use best score instead of play time. That's the only bridge: games get no native APIs and no user data.
- **Assets:** follow the content rules in section 5.

---

## 4. How things work

These are the answers to the open planning questions, as implemented.

| Question | Answer |
|---|---|
| **Popularity** | Plays in the last 30 days. Only sessions of 10 seconds or more count, and play time is capped by the server clock so it can't be inflated. Ties go to all-time plays, then TMDB popularity. |
| **Relevance** | The number of genres a game, or its movie, shares with the genres the player picked. |
| **Similar movies** | TMDB *recommendations* plus *similar*, then movies sharing two or more genres with the favorite. |
| **Rankings** | For each game, players are ranked by best score if the game reports scores, otherwise by total play time. The profile shows your rank in your 10 most-played games. There's no public leaderboard yet. One would show other people's nicknames, which brings the report-and-block duties of guideline 4.7.1. |
| **Delivery** | HTML5 bundles in Supabase Storage, run in a WebView. Added with the `publish-game` CLI; there's no web admin panel yet. |
| **Backend** | Supabase. Row level security gives each user access only to their own profile and sessions. Catalog and ranking queries go through database functions. |
| **Other platforms** | iOS for now. The same code can produce an Android build later. |

Other details:
- **Age gate:** each game has an age rating (4, 9, 13, 16 or 18+). Games rated above the player's declared age show a lock and can't be started, which the server also enforces.
- **Minimum age:** players must be **13 or older** to register, to stay clear of COPPA and GDPR-K rules for children's data. Change `MIN_AGE` in `src/components/profile-form.tsx` if you decide otherwise.

---

## 5. App Store checklist

Done in the app:
- **4.7 (HTML5 mini games):**
  - **Contained:** games run inside the app's WebView and can't navigate away.
  - **Reports:** a report button (⚑) on every game.
  - **No access to the device or data:** no native APIs or user data are exposed to games.
  - **Index:** a list of all games is under Profile → About.
  - **Age gate:** age ratings with a lock based on the declared age.
- **Account deletion** in the app, under Profile → Delete account (guideline 5.1.1(v)).
- **Sign in with Apple** offered next to Google (guideline 4.8).
- **TMDB:** logo and notice on every screen showing TMDB data, plus the About page.
- **Disclaimer:** "not affiliated with any film studio" is on the sign-in screen, in list footers and on About.
- **Clean branding:** no movie titles in the app name or icon.

Still to do before submitting:
- [ ] **Universal links for each game (4.7.4).** This needs a website domain:
  - Host an `apple-app-site-association` file and a simple games index page.
  - Add `ios.associatedDomains` to `app.json`.
  - The in-app route `/game/<slug>` is already there for those links to open.
- [ ] **Privacy policy** URL and the App Privacy answers in App Store Connect. The app collects name, date of birth, country, email and gameplay data.
- [ ] **Screenshots without movie titles or posters.** For example, show the game list with generic game names, or crop to the game view.
- [ ] **Bulletproof's in-game text.** As agreed, the game is unchanged, but it still shows "MATRIX BULLETPROOF", the name "NEO" and film quotes on its own screens. Apple or the studio could object, so consider a cleaned copy before release; the publish tool can point at any folder.
- [ ] **Review reports** in the Supabase table `game_reports`, and respond within a reasonable time.
- [ ] **Read Apple's guideline 4.7 again** before submitting. The rules for mini games change.

---

## Development

```sh
npx tsc --noEmit    # typecheck
npx expo lint       # lint
npx expo-doctor     # dependency and config checks
```

Movie Minigames is an independent fan project, not affiliated with or endorsed by any film studio. This product uses the TMDB API but is not endorsed or certified by TMDB.

---

## Working on the project (how changes reach people)

```sh
npm install
npm run setup:hooks   # once per clone: turns on .githooks/pre-push, which refuses pushes to main
npm run typecheck     # tsc --noEmit
npm test              # unit tests (node --test)
```

Every change is a short branch → Vercel preview → pull request into `main`. `main` is protected (PR only, the `check` job must pass). See `CLAUDE.md` for the path to production and the definition of done.
