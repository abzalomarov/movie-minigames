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
