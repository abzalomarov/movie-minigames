import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { posterUrl } from '@/lib/api';
import { colors, radius, spacing } from '@/lib/theme';

// Minigame row (requirement 4.2): small icon on the left; game name with the related movie underneath.
export function GameRow({ name, movieTitle, iconUrl, locked, ageRating, badge, onPress }: {
  name: string;
  movieTitle: string;
  iconUrl: string;
  locked?: boolean;
  ageRating?: number;
  badge?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, related movie ${movieTitle}${locked ? `, age ${ageRating} and up, locked` : ''}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Image source={iconUrl} style={styles.icon} contentFit="cover" transition={150} />
      <View style={styles.text}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {movieTitle}
        </Text>
      </View>
      {badge ? <Text style={styles.badge}>{badge}</Text> : null}
      {locked ? <Text style={styles.lock}>🔒 {ageRating}+</Text> : <Text style={styles.chevron}>›</Text>}
    </Pressable>
  );
}

// Movie row (requirement 4.3): poster on the left; title and number of games on the right.
export function MovieRow({ title, posterPath, year, gameCount, onPress }: {
  title: string;
  posterPath: string | null;
  year?: number | null;
  gameCount: number;
  onPress: () => void;
}) {
  const uri = posterUrl(posterPath, 'w92');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${gameCount} ${gameCount === 1 ? 'game' : 'games'}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {uri ? (
        <Image source={uri} style={styles.poster} contentFit="cover" transition={150} />
      ) : (
        <View style={[styles.poster, styles.posterEmpty]}>
          <Text style={{ fontSize: 20 }}>🎬</Text>
        </View>
      )}
      <View style={styles.text}>
        <Text style={styles.name} numberOfLines={2}>
          {title}
          {year ? <Text style={styles.year}>  {year}</Text> : null}
        </Text>
        <Text style={styles.sub}>
          {gameCount} {gameCount === 1 ? 'game' : 'games'}
        </Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.lg, minHeight: 72,
  },
  pressed: { backgroundColor: colors.surface },
  icon: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.surface },
  poster: { width: 46, height: 69, borderRadius: radius.sm, backgroundColor: colors.surface },
  posterEmpty: { alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  name: { color: colors.text, fontSize: 17, fontWeight: '600' },
  year: { color: colors.textFaint, fontSize: 15, fontWeight: '400' },
  sub: { color: colors.textMuted, fontSize: 14 },
  chevron: { color: colors.textFaint, fontSize: 24, marginLeft: spacing.xs },
  lock: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  badge: {
    color: colors.accent, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', borderWidth: 1,
    borderColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden',
  },
});
