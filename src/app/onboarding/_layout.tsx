import { Stack } from 'expo-router';

import { colors } from '@/lib/theme';

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.accent,
        headerTitleStyle: { color: colors.text },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
        headerBackButtonDisplayMode: 'minimal',
      }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="details" options={{ title: 'About you', headerBackVisible: false }} />
      <Stack.Screen name="genres" options={{ title: 'Your genres' }} />
      <Stack.Screen name="favorite" options={{ title: 'Favorite movie' }} />
      <Stack.Screen name="proposed" options={{ title: 'Picked for you' }} />
    </Stack>
  );
}
