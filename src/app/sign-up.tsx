import { makeRedirectUri } from 'expo-auth-session';
import { useState } from 'react';
import { Text } from 'react-native';

import { SocialSignIn } from '@/components/social-sign-in';
import { Button, Card, Divider, ErrorText, Muted, Screen, Subtitle, TextField } from '@/components/ui';
import { friendlyError, supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

// Step 1 of registration: create the login. The profile details come next, in onboarding.
export default function SignUp() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const signUp = async () => {
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address');
    if (password.length < 8) return setError('Use at least 8 characters for your password');
    if (password !== confirm) return setError("The passwords don't match");
    setBusy(true);
    const { data, error: e } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: makeRedirectUri() },
    });
    setBusy(false);
    if (e) return setError(friendlyError(e.message));
    // With email confirmation on, there's no session until the link in the email is opened.
    if (!data.session) setSentTo(email.trim());
  };

  if (sentTo) {
    return (
      <Screen>
        <Card>
          <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700' }}>Confirm your email</Text>
          <Subtitle>
            We sent a link to {sentTo}. Open it on this device to continue setting up your account.
          </Subtitle>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <SocialSignIn />
      <Divider label="or with email" />
      <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email"
        keyboardType="email-address" textContentType="emailAddress" />
      <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry
        autoComplete="new-password" textContentType="newPassword" />
      <TextField label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry
        autoComplete="new-password" textContentType="newPassword" onSubmitEditing={signUp} />
      <ErrorText>{error}</ErrorText>
      <Button title="Create account" onPress={signUp} loading={busy} />
      <Muted>Next, you’ll add a few details and pick the genres you like.</Muted>
    </Screen>
  );
}
