import { Image } from 'expo-image';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';

import { LegalFooter } from '@/components/attribution';
import { GameRow } from '@/components/rows';
import { ErrorText, Loading } from '@/components/ui';
import { type CatalogGame, getGames, posterUrl } from '@/lib/api';
import { colors, radius, spacing } from '@/lib/theme';

// An opened movie: its poster and title, then its games in the minigame row format (requirement 4.3).
export default function MovieScreen() {
  const { id, title } = useLocalSearchParams<{ id: string; title?: string }>();
  const [games, setGames] = useState<CatalogGame[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      getGames('popularity', Number(id)).then(setGames).catch((e) => setError(e.message));
    }, [id]),
  );

  const movieTitle = games?.[0]?.movie_title ?? title ?? '';
  const poster = posterUrl(games?.[0]?.movie_poster_path ?? null, 'w342');

  return (
    <>
      <Stack.Screen options={{ title: movieTitle }} />
      {!games && !error ? (
        <Loading />
      ) : (
        <FlatList
          data={games ?? []}
          keyExtractor={(g) => g.id}
          ListHeaderComponent={
            <View style={styles.header}>
              {poster ? <Image source={poster} style={styles.poster} contentFit="cover" transition={200} /> : null}
              <Text style={styles.title}>{movieTitle}</Text>
              <Text style={styles.count}>
                {games?.length ?? 0} {games?.length === 1 ? 'game' : 'games'}
              </Text>
              <ErrorText>{error}</ErrorText>
            </View>
          }
          renderItem={({ item }) => (
            <GameRow name={item.name} movieTitle={item.movie_title} iconUrl={item.icon_url} locked={item.locked}
              ageRating={item.age_rating}
              onPress={() => item.locked
                ? Alert.alert(`Rated ${item.age_rating}+`, 'This game is not available for your age.')
                : router.push(`/game/${item.slug}`)} />
          )}
          ListFooterComponent={<View style={{ paddingHorizontal: spacing.lg }}><LegalFooter /></View>}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', padding: spacing.lg, gap: spacing.sm },
  poster: { width: 160, height: 240, borderRadius: radius.md, backgroundColor: colors.surface },
  title: { color: colors.text, fontSize: 24, fontWeight: '700', textAlign: 'center' },
  count: { color: colors.textMuted, fontSize: 15 },
});
