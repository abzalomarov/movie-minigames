import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GameFrame } from '@/components/game-frame';
import { Button, Muted } from '@/components/ui';
import { type CatalogGame, finishPlay, getGame, reportGame, startPlay } from '@/lib/api';
import { colors, spacing } from '@/lib/theme';

type Loaded = { game: CatalogGame; html: string };

export default function GamePlayer() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [webReady, setWebReady] = useState(false);

  const session = useRef<number | null>(null);
  const best = useRef<number | null>(null);
  const playedMs = useRef(0);
  const resumedAt = useRef<number | null>(null);

  // Load the catalog entry, check the age gate on the server, open a play session and fetch the game page.
  // Supabase Storage serves .html as plain text, so the page is passed in as a string, with the bundle
  // folder as its base URL so the game's scripts, styles and assets load normally.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const game = await getGame(slug);
        if (!game) throw new Error('This game is no longer available.');
        if (game.locked) throw new Error(`This game is rated ${game.age_rating}+ and isn't available for your age.`);
        const res = await fetch(game.bundle_url + game.entry_file);
        if (!res.ok) throw new Error(`Could not download the game (${res.status}).`);
        const html = await res.text();
        const id = await startPlay(game.id);
        if (cancelled) return;
        session.current = id;
        resumedAt.current = Date.now();
        setLoaded({ game, html });
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Something went wrong');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  // Count only time actually spent in the game, in the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') resumedAt.current ??= Date.now();
      else if (resumedAt.current) {
        playedMs.current += Date.now() - resumedAt.current;
        resumedAt.current = null;
      }
    });
    return () => sub.remove();
  }, []);

  const close = () => {
    if (session.current !== null) {
      if (resumedAt.current) playedMs.current += Date.now() - resumedAt.current;
      finishPlay(session.current, playedMs.current / 1000, best.current).catch(() => {});
      session.current = null;
    }
    router.back();
  };

  const report = () => {
    if (!loaded) return;
    const title = 'Report this game';
    const message = 'Tell us what is wrong (offensive content, broken game, copyright…). We review every report.';
    // Alert.prompt is iOS only; the browser build (used for testing) falls back to window dialogs.
    const notify = (t: string, m: string) => (Platform.OS === 'web' ? window.alert(`${t}
${m}`) : Alert.alert(t, m));
    const send = async (reason?: string | null) => {
      if (!reason || reason.trim().length < 3) return;
      try {
        await reportGame(loaded.game.id, reason.trim());
        notify('Thanks', 'Your report was sent.');
      } catch (e) {
        notify('Could not send report', e instanceof Error ? e.message : '');
      }
    };
    if (Platform.OS === 'web') send(window.prompt(`${title}

${message}`));
    else Alert.prompt(title, message, send, 'plain-text');
  };

  const onScore = (value: number) => {
    best.current = Math.max(best.current ?? -Infinity, value);
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <View style={styles.bar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close game" onPress={close} hitSlop={12} style={styles.barBtn}>
          <Text style={styles.barIcon}>✕</Text>
        </Pressable>
        <Text style={styles.barTitle} numberOfLines={1}>{loaded?.game.name ?? ''}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Report this game" onPress={report} hitSlop={12}
          style={styles.barBtn} disabled={!loaded}>
          <Text style={[styles.barIcon, { fontSize: 15 }]}>⚑</Text>
        </Pressable>
      </View>

      {error ? (
        <View style={styles.center}>
          <Muted style={{ textAlign: 'center', fontSize: 16 }}>{error}</Muted>
          <Button title="Back" variant="secondary" onPress={close} style={{ alignSelf: 'stretch' }} />
        </View>
      ) : loaded ? (
        <View style={{ flex: 1 }}>
          <GameFrame
            html={loaded.html}
            baseUrl={loaded.game.bundle_url}
            onScore={onScore}
            onLoad={() => setWebReady(true)}
            onError={() => setError('The game failed to load. Check your connection and try again.')}
          />
          {!webReady ? (
            <View style={[StyleSheet.absoluteFill, styles.center]}>
              <ActivityIndicator color={colors.textMuted} />
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.center}>
          <ActivityIndicator color={colors.textMuted} />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  bar: {
    height: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, backgroundColor: colors.background,
  },
  barBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  barIcon: { color: colors.text, fontSize: 18, fontWeight: '600' },
  barTitle: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '600', textAlign: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl, backgroundColor: colors.background },
});
