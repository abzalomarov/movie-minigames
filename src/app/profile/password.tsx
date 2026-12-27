import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Button, ErrorText, Muted, Screen, TextField } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

// Change (or, for Google/Apple accounts, set) the password.
export default function Password() {
  const { session } = useAuth();
  const user = session?.user;
  // Email accounts confirm their current password first. Google/Apple-only accounts have none yet.
  const hasPassword = !!user?.identities?.some((i) => i.provider === 'email');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setError(null);
    if (next.length < 8) return setError('Use at least 8 characters');
    if (next !== confirm) return setError("The new passwords don't match");
    setBusy(true);
    try {
      if (hasPassword && user?.email) {
        const { error: e } = await supabase.auth.signInWithPassword({ email: user.email, password: current });
        if (e) throw new Error('Your current password is incorrect');
      }
      const { error: e } = await supabase.auth.updateUser({ password: next });
      if (e) throw e;
      Alert.alert('Password updated');
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update password');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      {hasPassword ? (
        <TextField label="Current password" value={current} onChangeText={setCurrent} secureTextEntry
          autoComplete="current-password" textContentType="password" />
      ) : (
        <Muted>You signed in with Google or Apple. Set a password to also sign in with your email.</Muted>
      )}
      <TextField label="New password" value={next} onChangeText={setNext} secureTextEntry autoComplete="new-password"
        textContentType="newPassword" />
      <TextField label="Confirm new password" value={confirm} onChangeText={setConfirm} secureTextEntry
        autoComplete="new-password" textContentType="newPassword" onSubmitEditing={save} />
      <ErrorText>{error}</ErrorText>
      <Button title={hasPassword ? 'Change password' : 'Set password'} onPress={save} loading={busy} />
    </Screen>
  );
}
