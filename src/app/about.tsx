import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Disclaimer, TmdbAttribution } from '@/components/attribution';
import { Card, Label, Muted, Screen } from '@/components/ui';
import { type CatalogGame, getGames } from '@/lib/api';
import { colors, spacing } from '@/lib/theme';

// About & legal, including the index of all games (App Store guideline 4.7.4).
export default function About() {
  const [games, setGames] = useState<CatalogGame[]>([]);
  useEffect(() => {
    getGames('popularity').then(setGames).catch(() => {});
  }, []);

  return (
    <Screen>
      <Card>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>Movie Minigames</Text>
        <Muted>Version {Constants.expoConfig?.version}</Muted>
        <Disclaimer />
      </Card>

      <Card>
        <Label>Movie data</Label>
        <TmdbAttribution />
      </Card>

      <Label>All games</Label>
      <Card style={{ gap: spacing.sm }}>
        {games.map((g) => (
          <Pressable key={g.id} accessibilityRole="link" onPress={() => !g.locked && router.push(`/game/${g.slug}`)}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }}>
              <Text style={{ color: colors.text, fontSize: 15, flex: 1 }}>
                {g.name} <Text style={{ color: colors.textFaint }}>· {g.movie_title}</Text>
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 13 }}>{g.age_rating}+</Text>
            </View>
          </Pressable>
        ))}
        {!games.length ? <Muted>No games yet.</Muted> : null}
      </Card>
      <Muted>
        Games are HTML5 mini games that run inside the app. Each shows its age rating, and games rated above your age
        stay locked. Use the ⚑ button while playing to report a game.
      </Muted>
    </Screen>
  );
}
