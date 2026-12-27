import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LegalFooter } from '@/components/attribution';
import { GameRow } from '@/components/rows';
import { Button, ErrorText, Loading, Muted, Subtitle } from '@/components/ui';
import { getProposedGames, getRelatedMovieIds, type ProposedGame } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { markOnboarded } from '@/lib/profile';
import { colors, spacing } from '@/lib/theme';

const BADGE = { favorite: 'Your pick', similar: 'Similar', genre: 'Same genre' } as const;

// Onboarding: games from the favourite movie, from similar movies (TMDB recommendations and
// "similar"), then from movies sharing its genres.
export default function Proposed() {
  const { id, title, genres } = useLocalSearchParams<{ id: string; title: string; genres: string }>();
  const movieId = Number(id);
  const { session, refresh } = useAuth();
  const [games, setGames] = useState<ProposedGame[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const related = await getRelatedMovieIds(movieId).catch(() => [] as number[]);
        const genreIds = (genres ?? '').split(',').filter(Boolean).map(Number);
        setGames(await getProposedGames(movieId, related, genreIds));
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load games');
        setGames([]);
      }
    })();
  }, [movieId, genres]);

  const finish = async () => {
    setBusy(true);
    const err = await markOnboarded(session!.user.id, movieId);
    if (err) {
      setBusy(false);
      return setError(err);
    }
    await refresh(); // the main page becomes available and opens
  };

  const play = async (g: ProposedGame) => {
    if (g.locked) return Alert.alert(`Rated ${g.age_rating}+`, 'This game is not available for your age.');
    router.push(`/game/${g.slug}`);
  };

  if (!games) return <Loading />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['bottom']}>
      <FlatList
        data={games}
        keyExtractor={(g) => g.id}
        ListHeaderComponent={
          <View style={{ padding: spacing.lg, gap: spacing.sm }}>
            <Subtitle>
              {games.length ? `Because you like ${title}:` : `We don't have games for ${title} or similar movies yet.`}
            </Subtitle>
            {!games.length ? <Muted>New games are added regularly, so check back soon. Meanwhile, explore everything on the main page.</Muted> : null}
            <ErrorText>{error}</ErrorText>
          </View>
        }
        renderItem={({ item }) => (
          <GameRow name={item.name} movieTitle={item.movie_title} iconUrl={item.icon_url} locked={item.locked}
            ageRating={item.age_rating} badge={BADGE[item.reason]} onPress={() => play(item)} />
        )}
        ListFooterComponent={<View style={{ paddingHorizontal: spacing.lg }}><LegalFooter /></View>}
      />
      <View style={{ padding: spacing.lg }}>
        <Button title="Go to main page" onPress={finish} loading={busy} />
      </View>
    </SafeAreaView>
  );
}
