import { router } from 'expo-router';
import { useState } from 'react';

import { GenrePicker } from '@/components/profile-form';
import { Button, ErrorText, Screen, Subtitle } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { MIN_GENRES } from '@/lib/genres';
import { saveGenres } from '@/lib/profile';

// Registration, step 3: genres. These drive "For you" (relevance) sorting.
export default function Genres() {
  const { session, genres, refresh } = useAuth();
  const [selected, setSelected] = useState<number[]>(genres);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const next = async () => {
    if (selected.length < MIN_GENRES) return setError('Pick at least one genre');
    setBusy(true);
    const err = await saveGenres(session!.user.id, selected);
    setBusy(false);
    if (err) return setError(err);
    await refresh();
    router.push('/onboarding/favorite');
  };

  return (
    <Screen footer={<Button title={`Continue${selected.length ? ` (${selected.length})` : ''}`} onPress={next} loading={busy} />}>
      <Subtitle>What do you like to watch? Pick as many as you like.</Subtitle>
      <GenrePicker selected={selected} onChange={(ids) => { setSelected(ids); setError(null); }} />
      <ErrorText>{error}</ErrorText>
    </Screen>
  );
}
