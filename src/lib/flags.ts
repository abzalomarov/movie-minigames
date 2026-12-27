// Feature flags. They are read at build time from EXPO_PUBLIC_FLAG_* variables, so each
// Vercel environment decides what it ships: Preview builds set them to "1", Production leaves them unset.
// A flag is OFF unless its variable is exactly "1" or "true".
const on = (value: string | undefined) => value === '1' || value === 'true';

export const flags = {
  // Eye button on the password field of the sign-in screen.
  showPasswordToggle: on(process.env.EXPO_PUBLIC_FLAG_SHOW_PASSWORD),
} as const;

export { on as isFlagOn };
