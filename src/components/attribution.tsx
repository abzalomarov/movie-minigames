import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '@/lib/theme';

// TMDB's terms require attribution wherever their data is shown (requirement 8).
export function TmdbAttribution() {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="Movie data from TMDB. Opens themoviedb.org"
      onPress={() => WebBrowser.openBrowserAsync('https://www.themoviedb.org/')}
      style={styles.wrap}>
      <Image source={require('@/assets/images/tmdb-logo.svg')} style={styles.logo} contentFit="contain" />
      <Text style={styles.text}>This product uses the TMDB API but is not endorsed or certified by TMDB.</Text>
    </Pressable>
  );
}

// Requirement 9: the app is not affiliated with any film studio.
export function Disclaimer() {
  return (
    <Text style={styles.text}>
      Movie Minigames is an independent fan project. It is not affiliated with, sponsored or endorsed by any film
      studio. Movie titles are shown for reference only.
    </Text>
  );
}

export function LegalFooter() {
  return (
    <View style={{ gap: spacing.md, paddingVertical: spacing.lg }}>
      <TmdbAttribution />
      <Disclaimer />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm, alignItems: 'flex-start' },
  logo: { width: 130, height: 17 },
  text: { color: colors.textFaint, fontSize: 12, lineHeight: 17 },
});
