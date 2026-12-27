import { router } from 'expo-router';
import { useState } from 'react';

import { GenrePicker, ProfileForm, SAVE_FAILED, type ProfileValues } from '@/components/profile-form';
import { Button, ErrorText, Label, Muted, Screen, TextField } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { MIN_GENRES } from '@/lib/genres';
import { saveGenres } from '@/lib/profile';
import { supabase } from '@/lib/supabase';
import { spacing } from '@/lib/theme';

// Update account details: profile fields, genres and email.
export default function EditProfile() {
  const { session, profile, genres, refresh } = useAuth();
  const [selected, setSelected] = useState<number[]>(genres);
  const [genreMsg, setGenreMsg] = useState<string | null>(null);
  const [savingGenres, setSavingGenres] = useState(false);
  const [genreSaved, setGenreSaved] = useState(false);
  const [email, setEmail] = useState(session?.user.email ?? '');
  const [emailMsg, setEmailMsg] = useState<string | null>(null);

  if (!profile || !session) return null;

  const saveProfile = async (v: ProfileValues) => {
    const { error } = await supabase.from('profiles').update(v).eq('id', profile.id);
    if (error) return error.code === '23505' ? 'nickname_taken' : SAVE_FAILED;
    await refresh();
    router.back();
    return null;
  };

  const updateGenres = async () => {
    if (selected.length < MIN_GENRES) return setGenreMsg('Pick at least one genre');
    setSavingGenres(true);
    setGenreMsg(null);
    setGenreSaved(false);
    try {
      const err = await saveGenres(profile.id, selected);
      if (err) return setGenreMsg(SAVE_FAILED);
      await refresh();
      setGenreSaved(true); // inline, because Alert.alert does nothing in a web browser
    } catch {
      setGenreMsg(SAVE_FAILED);
    } finally {
      setSavingGenres(false);
    }
  };

  const changeEmail = async () => {
    const next = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(next)) return setEmailMsg('Enter a valid email address');
    try {
      const { error } = await supabase.auth.updateUser({ email: next });
      setEmailMsg(error ? error.message : `Check ${next} (and your current inbox) to confirm the change.`);
    } catch {
      setEmailMsg(SAVE_FAILED);
    }
  };

  return (
    <Screen>
      <ProfileForm initial={profile} submitLabel="Save details" onSubmit={saveProfile} />

      <Label>Genres</Label>
      <GenrePicker selected={selected} onChange={(g) => { setSelected(g); setGenreSaved(false); }} />
      <ErrorText>{genreMsg}</ErrorText>
      {genreSaved ? <Muted>{'Saved. "For you" sorting now uses your new genres.'}</Muted> : null}
      <Button title="Save genres" variant="secondary" onPress={updateGenres} loading={savingGenres} />

      <Label>Email</Label>
      <TextField label="Email address" value={email} onChangeText={setEmail} autoCapitalize="none"
        keyboardType="email-address" textContentType="emailAddress" />
      {emailMsg ? <Muted>{emailMsg}</Muted> : null}
      <Button title="Change email" variant="secondary" onPress={changeEmail} style={{ marginBottom: spacing.xl }} />
    </Screen>
  );
}
