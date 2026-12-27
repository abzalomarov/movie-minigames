import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, ErrorText, Label, Muted, Screen } from '@/components/ui';
import { deleteMyAccount, getTopGames, type TopGame } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { countryName, flag } from '@/lib/countries';
import { supabase } from '@/lib/supabase';
import { colors, radius, spacing } from '@/lib/theme';

const duration = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return h ? `${h}h ${m}m` : m ? `${m}m` : `${s}s`;
};

// Profile (requirement 5): account details, password, and your ranking in your 10 most-played games.
export default function Profile() {
  const { session, profile } = useAuth();
  const [top, setTop] = useState<TopGame[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      getTopGames().then(setTop).catch((e) => setError(e.message));
    }, []),
  );

  const confirmDelete = () =>
    Alert.alert('Delete account?', 'Your profile, play history and rankings will be permanently deleted. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteMyAccount();
            await supabase.auth.signOut();
          } catch (e) {
            Alert.alert('Could not delete account', e instanceof Error ? e.message : '');
          }
        },
      },
    ]);

  if (!profile) return null;

  return (
    <Screen>
      <View style={styles.head}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{profile.nickname.slice(0, 1).toUpperCase()}</Text>
        </View>
        <Text style={styles.nick}>{profile.nickname}</Text>
        <Muted>
          {profile.first_name} {profile.last_name} · {flag(profile.country_code)} {countryName(profile.country_code)}
        </Muted>
        <Muted>{session?.user.email}</Muted>
      </View>

      <Label>Your top games</Label>
      <Card style={{ padding: 0, gap: 0 }}>
        {top === null ? (
          <Muted style={{ padding: spacing.lg }}>Loading…</Muted>
        ) : top.length === 0 ? (
          <Muted style={{ padding: spacing.lg }}>Play a few games and your rankings will show up here.</Muted>
        ) : (
          top.map((g, i) => (
            <Pressable key={g.game_id} accessibilityRole="button"
              accessibilityLabel={`${g.name}, rank ${g.my_rank} of ${g.players}`}
              onPress={() => router.push(`/game/${g.slug}`)}
              style={[styles.topRow, i > 0 && styles.topRowBorder]}>
              <Text style={styles.place}>{i + 1}</Text>
              <Image source={g.icon_url} style={styles.icon} />
              <View style={{ flex: 1 }}>
                <Text style={styles.gameName} numberOfLines={1}>{g.name}</Text>
                <Text style={styles.gameSub} numberOfLines={1}>
                  {g.movie_title} · {duration(g.my_seconds)} played
                  {g.ranked_by === 'score' && g.best_score !== null ? ` · best ${g.best_score}` : ''}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.rank}>#{g.my_rank}</Text>
                <Text style={styles.gameSub}>of {g.players}</Text>
              </View>
            </Pressable>
          ))
        )}
      </Card>
      <Muted>Ranked by best score when a game reports scores, otherwise by total time played.</Muted>
      <ErrorText>{error}</ErrorText>

      <View style={{ gap: spacing.sm }}>
        <Button title="Account details" variant="secondary" onPress={() => router.push('/profile/edit')} />
        <Button title="Change password" variant="secondary" onPress={() => router.push('/profile/password')} />
        <Button title="About & legal" variant="secondary" onPress={() => router.push('/about')} />
        <Button title="Sign out" variant="ghost" onPress={() => supabase.auth.signOut()} />
        <Button title="Delete account" variant="danger" onPress={confirmDelete} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.md },
  avatar: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  avatarText: { color: colors.accentText, fontSize: 32, fontWeight: '800' },
  nick: { color: colors.text, fontSize: 22, fontWeight: '700' },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, minHeight: 64 },
  topRowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  place: { color: colors.textFaint, width: 20, textAlign: 'center', fontSize: 15, fontWeight: '700' },
  icon: { width: 40, height: 40, borderRadius: radius.sm, backgroundColor: colors.surfaceHigh },
  gameName: { color: colors.text, fontSize: 16, fontWeight: '600' },
  gameSub: { color: colors.textMuted, fontSize: 13 },
  rank: { color: colors.accent, fontSize: 18, fontWeight: '800' },
});
