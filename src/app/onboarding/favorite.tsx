import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TmdbAttribution } from '@/components/attribution';
import { Button, ErrorText, Subtitle } from '@/components/ui';
import { posterUrl, searchMovies, type TmdbMovie } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { markOnboarded } from '@/lib/profile';
import { colors, radius, spacing } from '@/lib/theme';

// Onboarding: search TMDB for a favourite movie, or skip straight to the main page (requirement 3).
export default function Favorite() {
  const { session, refresh } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<TmdbMovie[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [skipping, setSkipping] = useState(false);

  // Debounced search. "loading" is switched on as the user types (see onChangeText).
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const r = await searchMovies(q);
        if (!cancelled) {
          setResults(r);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Search failed');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query]);

  const pick = (m: TmdbMovie) =>
    router.push({ pathname: '/onboarding/proposed', params: { id: String(m.id), title: m.title, genres: m.genre_ids.join(',') } });

  const skip = async () => {
    setSkipping(true);
    const err = await markOnboarded(session!.user.id);
    if (err) {
      setSkipping(false);
      return setError(err);
    }
    await refresh(); // the main page becomes available and opens
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['bottom']}>
      <View style={{ padding: spacing.lg, gap: spacing.md }}>
        <Subtitle>What’s your favorite movie? We’ll pick games from it and from similar films.</Subtitle>
        <TextInput value={query} onChangeText={(t) => { setQuery(t); setLoading(t.trim().length >= 2); }} placeholder="Search movies" placeholderTextColor={colors.textFaint}
          autoFocus autoCorrect={false} returnKeyType="search" keyboardAppearance="dark" clearButtonMode="while-editing"
          accessibilityLabel="Search movies" style={styles.search} />
        <ErrorText>{error}</ErrorText>
      </View>
      <FlatList
        data={query.trim().length < 2 ? [] : results}
        keyExtractor={(m) => String(m.id)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListEmptyComponent={
          loading ? <ActivityIndicator color={colors.textMuted} style={{ marginTop: spacing.xl }} /> : null
        }
        renderItem={({ item }) => {
          const uri = posterUrl(item.poster_path, 'w92');
          return (
            <Pressable accessibilityRole="button" accessibilityLabel={`${item.title}${item.release_year ? `, ${item.release_year}` : ''}`}
              onPress={() => pick(item)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}>
              {uri ? <Image source={uri} style={styles.poster} /> : <View style={[styles.poster, { alignItems: 'center', justifyContent: 'center' }]}><Text>🎬</Text></View>}
              <View style={{ flex: 1 }}>
                <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
                {item.release_year ? <Text style={styles.year}>{item.release_year}</Text> : null}
              </View>
            </Pressable>
          );
        }}
        ListFooterComponent={results.length && query.trim().length >= 2 ? <View style={{ padding: spacing.lg }}><TmdbAttribution /></View> : null}
      />
      <View style={{ padding: spacing.lg }}>
        <Button title="Skip for now" variant="secondary" onPress={skip} loading={skipping} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  search: {
    minHeight: 44, borderRadius: radius.sm + 2, backgroundColor: colors.surface, color: colors.text,
    paddingHorizontal: spacing.md, fontSize: 17,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  poster: { width: 40, height: 60, borderRadius: 6, backgroundColor: colors.surface },
  title: { color: colors.text, fontSize: 17, fontWeight: '600' },
  year: { color: colors.textFaint, fontSize: 14 },
});
