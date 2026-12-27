# Movie Minigames: rules for Claude

See AGENTS.md for the Expo rules. Extra rules for this project:

## A UI change is not done until Claude has clicked through it in Chrome

Any change to a screen, form, button or message is **not finished** until Claude has run the web build and walked through the affected scenario in Chrome like an ordinary user, then reported:

1. what it clicked and what it saw;
2. console errors and warnings;
3. failed network requests (status and URL);
4. the result after reloading the page.

Typecheck and lint passing is not enough. If Chrome cannot be used, say so. Do not call the work done.

## A failed save must show an error on screen

Every save, send or delete shows a visible error message when it fails (offline, server error, thrown exception). Never swallow the error and never leave the user with a silent button. Use the shared `SAVE_FAILED` text from `src/components/profile-form.tsx`. Do not rely on `Alert.alert`: it does nothing in a web browser.

## Before declaring any task done

`npx tsc --noEmit` and `npx expo lint` pass.

## Path to production

Nothing reaches production except through a pull request into `main`.

1. `git switch -c short-branch-name` (never work on `main`).
2. Commit with **explicit paths**: `git add -- src/app/sign-in.tsx tests/`. Never `git add -A` or `git add .`.
3. `git push -u origin short-branch-name`. Vercel builds a **preview** automatically (flags set in Preview are ON).
4. Open a pull request into `main`. The `check` job (typecheck + tests) must be green. `main` is protected: PR only, CI required, no exceptions for admins.
5. Merge. Vercel deploys `main` to **production** (https://movie-minigames-gamma.vercel.app). Flags are OFF there unless set for Production.

A local `pre-push` hook (`.githooks/`, enable with `npm run setup:hooks`) refuses any push to `main` and lists the commits that would have gone out.

## Definition of done (a change is NOT done until all four are true)

1. **New build.** Name the deployment ID of the new production build (`npx vercel ls` or the Vercel dashboard) and confirm it is the latest, built from the merge commit.
2. **A real action in production.** On the production URL (not preview, not localhost) perform the actual user action the change is about, end to end, and say what happened.
3. **Logs if the result is odd.** If anything looks wrong or surprising, read the logs (`npx vercel logs <deployment-url>`, browser console, failed network requests) before saying anything else. Do not guess.
4. **375 px width.** Check the changed screen at a 375 px wide viewport (phone) and confirm nothing is cut off or overlapping.

Only after all four may Claude say "done".

## Feature flags

New or risky features sit behind a flag in `src/lib/flags.ts`, read from `EXPO_PUBLIC_FLAG_*` at build time. Preview sets the flag to `1`, Production leaves it unset (off). Turning a feature on in production is a separate, deliberate step: add the variable to Production and redeploy.
