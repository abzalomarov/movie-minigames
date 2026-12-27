import { Redirect } from 'expo-router';

import { useAuth } from '@/lib/auth';

// Resume onboarding at the first unfinished step (for example, after the app was closed half-way).
export default function OnboardingStart() {
  const { profile, genres } = useAuth();
  if (!profile) return <Redirect href="/onboarding/details" />;
  if (!genres.length) return <Redirect href="/onboarding/genres" />;
  return <Redirect href="/onboarding/favorite" />;
}
