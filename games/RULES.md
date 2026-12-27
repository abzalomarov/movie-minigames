# Rules for new games

Check this list each time you make or update a game. The rules come from how the app runs games, from Apple's App Store guidelines (4.7 for HTML5 mini games), and from copyright.

---

## 1. Content and copyright

The game is *inspired by* a movie. It must not copy the movie.

- [ ] **No movie titles** in the game name, icon, description or anywhere on screen. Use your own name, for example "Bulletproof", not "Matrix Bulletproof".
- [ ] **No character names**, for example "the hero" or "the agent", not "Neo".
- [ ] **No quotes or dialogue** from the film.
- [ ] **No studio material:** posters, screenshots, logos, soundtrack, sound effects or actor likenesses.
- [ ] **Only assets you have the rights to:** your own work, or free assets whose license allows commercial use (CC0, for example). Write the source in the game's folder.
- [ ] **No sexual content, hate or real-world violence.** Pick an honest age rating (section 4).

The app already links the game to its movie through TMDB, so the game itself doesn't need to name the movie.

## 2. Technical rules

The app downloads the game's entry page and runs it inside a WebView on iPhone and iPad.

- [ ] **One HTML file only:** the entry file (usually `index.html`). Supabase Storage serves other `.html` files as plain text, so they won't open.
- [ ] **Relative paths for everything:** `js/main.js` and `img/ship.png`, never `/js/main.js` or `C:\...`.
- [ ] **Allowed file types:** JS, CSS, PNG, JPG, WebP, GIF, SVG, MP3, OGG, WAV, M4A, GLB/GLTF, WOFF/WOFF2/TTF, JSON, TXT and WASM. Anything else, add to `MIME` in `tools/publish-game.mjs` first.
- [ ] **External scripts from a CDN are fine,** for example Three.js from jsdelivr. Pin an exact version.
- [ ] **No links or navigation out of the game.** The app blocks them, and Apple requires games to stay contained.
- [ ] **No pop-ups, `window.open`, `alert` or `prompt`.**
- [ ] **No accounts, logins, ads, in-app purchases, tracking or analytics** inside the game.
- [ ] **No device features:** no camera, microphone, location, contacts or notifications.
- [ ] **No collecting or sending of player data.** The game gets no user data and must not ask for any.
- [ ] **Small and fast:** aim for under 10 MB in total, and the game should start within a few seconds on mobile data.
- [ ] **Works offline after loading** where possible. Don't depend on your own server.

## 3. Mobile play

- [ ] **Touch controls are the main input.** Keyboard and mouse can be extras for testing.
- [ ] **Fits every screen:** iPhone SE up to iPad Pro, portrait and landscape (or set `orientation` in the manifest).
- [ ] **Add the viewport tag** in `<head>`:
  ```html
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
  ```
- [ ] **No page scrolling or zooming** while playing (`touch-action: none` on the game area).
- [ ] **Sound starts only after the first tap.** iOS blocks audio before a user gesture.
- [ ] **Readable text,** at least 16 px, with buttons at least 44×44 px.
- [ ] **Pauses cleanly** when the app goes to the background (listen for `visibilitychange`).
- [ ] **A round lasts 30 seconds to a few minutes.** These are short minigames.

## 4. Age rating

Choose the rating that fits the strongest content in the game. Younger players see a lock and can't open the game.

| Rating | Fits |
|---|---|
| **4** | No violence, nothing scary. |
| **9** | Mild cartoon or fantasy violence, mild scares. |
| **13** | Action violence without blood, tense or scary moments. |
| **16** | Realistic violence, horror, mild blood. |
| **18** | Intense violence or horror. Try to avoid it, because it narrows the audience. |

## 5. Scores (optional)

When a game reports scores, rankings use each player's **best score**. Otherwise they use **total play time**.

```js
// Call this whenever the player finishes a round. A higher number means better.
window.MovieMinigames?.reportScore(score);
```

- [ ] Use a plain number, where **higher is better**. For time-based games, convert to points.
- [ ] Use the `?.` so the game still works when opened outside the app.
- [ ] This is the only bridge to the app. Don't try to call anything else.

## 6. Files and manifest

Put the game's description in `games/<slug>/` here:

```
games/<slug>/
  game.json     the manifest
  icon.png      square PNG, 512×512 or larger, no movie title or logo
```

```json
{
  "slug": "my-game",
  "name": "My Game",
  "description": "One or two sentences shown in the app.",
  "movieTmdbId": 603,
  "genres": [28, 878],
  "ageRating": 13,
  "orientation": "any",
  "icon": "icon.png",
  "source": "../../../My Game",
  "include": ["index.html", "css/", "js/", "img/"],
  "entry": "index.html"
}
```

| Field | Rule |
|---|---|
| `slug` | 2-48 characters: lowercase letters, digits and dashes. It's the game's permanent ID, so **never change it after publishing.** |
| `name` | Up to 40 characters, with no movie title in it. |
| `description` | One or two sentences about the gameplay, with no movie title in it. |
| `movieTmdbId` | The number in the movie's TMDB address: themoviedb.org/movie/**603**. |
| `genres` | TMDB genre IDs (table below). They decide who sees the game under "For you". |
| `ageRating` | 4, 9, 13, 16 or 18 (section 4). |
| `orientation` | `any`, `portrait` or `landscape`. |
| `source` | The folder with the game's code, relative to `game.json`. |
| `include` | Only the files and folders the game needs. Anything not listed isn't uploaded. |
| `entry` | The HTML file that starts the game (default `index.html`). |
| `published` | Set it to `false` and publish again to take the game down. |

**TMDB genre IDs:** 28 Action · 12 Adventure · 16 Animation · 35 Comedy · 80 Crime · 99 Documentary · 18 Drama · 10751 Family · 14 Fantasy · 36 History · 27 Horror · 10402 Music · 9648 Mystery · 10749 Romance · 878 Science Fiction · 53 Thriller · 10752 War · 37 Western

## 7. Test, then publish

1. **On its own:** open `index.html` in a browser and play a full round. Then press F12, turn on the phone/tablet view, and check that it fits a small phone in both orientations.
2. **Dry run:** check the file list and make sure nothing is missing and nothing extra is included.
   ```sh
   node tools/publish-game.mjs games/<slug>/game.json --dry-run
   ```
3. **Publish:** the game goes live for everyone straight away.
   ```sh
   node tools/publish-game.mjs games/<slug>/game.json
   ```
4. **In the app:** refresh, open the game, play a round, and check that the age lock and score (if used) behave.

**To update a game:** change its files and publish again. Every version goes into a new folder, so people mid-game aren't affected.
**To remove a game:** add `"published": false` to its manifest and publish again.

---

## Quick checklist

- [ ] No movie titles, names, quotes, posters or music anywhere
- [ ] All assets are mine or properly licensed
- [ ] One HTML file, relative paths, allowed file types
- [ ] No links out, pop-ups, ads, tracking or data collection
- [ ] Touch controls, fits iPhone and iPad, sound after first tap
- [ ] Honest age rating
- [ ] `reportScore` used with higher = better (if scored)
- [ ] `game.json` and a 512×512 icon in `games/<slug>/`
- [ ] Tested in the browser's phone view, then dry run, then published, then checked in the app
