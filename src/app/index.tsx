import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { LegalFooter } from '@/components/attribution';
import { GameRow, MovieRow } from '@/components/rows';
import { ErrorText, Loading, Muted, Segmented } from '@/components/ui';
import { type CatalogGame, type CatalogMovie, getGames, getMovies, type SortMode } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, spacing } from '@/lib/theme';

type View_ = 'games' | 'movies';

// Main page (requirement 4): a Minigames/Movies toggle, each sortable by popularity or relevance.
export default function Main() {
  const { profile } = useAuth();
  const [view, setView] = useState<View_>('games');
  const [sort, setSort] = useState<SortMode>('popularity');
  const [games, setGames] = useState<CatalogGame[] | null>(null);
  const [movies, setMovies] = useState<CatalogMovie[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      if (view === 'games') setGames(await getGames(sort));
      else setMovies(await getMovies(sort));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load');
    }
  }, [view, sort]);

  // Reload whenever the screen is shown, so newly published games appear without an app update.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const openGame = (g: CatalogGame) => {
    if (g.locked) return Alert.alert(`Rated ${g.age_rating}+`, 'This game is not available for your age.');
    router.push(`/game/${g.slug}`);
  };

  const header = (
    <View style={styles.controls}>
      <Segmented label="View" value={view} onChange={setView}
        options={[{ value: 'games', label: 'Minigames' }, { value: 'movies', label: 'Movies' }]} />
      <View style={styles.sortRow}>
        <Text style={styles.sortLabel}>Sort</Text>
        <View style={{ flex: 1 }}>
          <Segmented label="Sort by" value={sort} onChange={setSort}
            options={[{ value: 'popularity', label: 'Popular' }, { value: 'relevance', label: 'For you' }]} />
        </View>
      </View>
      {sort === 'relevance' ? <Muted>Sorted by the genres you picked. Change them in your profile.</Muted> : null}
      <ErrorText>{error}</ErrorText>
    </View>
  );

  const profileButton = () => (
    <Pressable accessibilityRole="button" accessibilityLabel="Profile" onPress={() => router.push('/profile')} hitSlop={8}
      style={styles.avatar}>
      <Text style={styles.avatarText}>{(profile?.nickname ?? '?').slice(0, 1).toUpperCase()}</Text>
    </Pressable>
  );

  const data = view === 'games' ? games : movies;
  const empty = data && !data.length ? (
    <View style={{ padding: spacing.xl }}>
      <Muted style={{ textAlign: 'center' }}>No games yet. New ones are added regularly, so pull down to refresh.</Muted>
    </View>
  ) : null;

  return (
    <>
      <Stack.Screen options={{ headerRight: profileButton }} />
      {data === null && !error ? (
        <Loading />
      ) : view === 'games' ? (
        <FlatList
          data={games ?? []}
          keyExtractor={(g) => g.id}
          contentInsetAdjustmentBehavior="automatic"
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textMuted} />}
          renderItem={({ item }) => (
            <GameRow name={item.name} movieTitle={item.movie_title} iconUrl={item.icon_url} locked={item.locked}
              ageRating={item.age_rating} onPress={() => openGame(item)} />
          )}
          ListFooterComponent={<View style={styles.footer}><LegalFooter /></View>}
        />
      ) : (
        <FlatList
          data={movies ?? []}
          keyExtractor={(m) => String(m.tmdb_id)}
          contentInsetAdjustmentBehavior="automatic"
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textMuted} />}
          renderItem={({ item }) => (
            <MovieRow title={item.title} posterPath={item.poster_path} year={item.release_year} gameCount={item.game_count}
              onPress={() => router.push({ pathname: '/movie/[id]', params: { id: String(item.tmdb_id), title: item.title } })} />
          )}
          ListFooterComponent={<View style={styles.footer}><LegalFooter /></View>}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  controls: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md },
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  sortLabel: { color: colors.textMuted, fontSize: 14, fontWeight: '600' },
  footer: { paddingHorizontal: spacing.lg },
  avatar: {
    width: 34, height: 34, borderRadius: 17, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: colors.accentText, fontSize: 16, fontWeight: '800' },
});
