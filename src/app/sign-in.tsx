import { makeRedirectUri } from 'expo-auth-session';
import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Disclaimer } from '@/components/attribution';
import { SocialSignIn } from '@/components/social-sign-in';
import { Button, Divider, ErrorText, Screen, Subtitle, TextField } from '@/components/ui';
import { flags } from '@/lib/flags';
import { friendlyError, supabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const signIn = async () => {
    setError(null);
    if (!email.trim() || !password) return setError('Enter your email and password');
    setBusy(true);
    const { error: e } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (e) setError(e.message === 'Invalid login credentials' ? 'Wrong email or password' : friendlyError(e.message));
  };

  const forgot = async () => {
    if (!email.trim()) return setError('Enter your email first, then tap "Forgot password?"');
    const { error: e } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: makeRedirectUri() });
    if (e) setError(friendlyError(e.message));
    else Alert.alert('Check your email', 'We sent you a link to reset your password.');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <Screen>
        <View style={{ alignItems: 'center', gap: spacing.md, marginTop: spacing.xl }}>
          <Image source={require('@/assets/images/icon.png')} style={{ width: 88, height: 88, borderRadius: 20 }} />
          <Text style={{ color: colors.text, fontSize: 30, fontWeight: '800' }}>Movie Minigames</Text>
          <Subtitle>Quick games inspired by the films you love.</Subtitle>
        </View>

        <SocialSignIn />
        <Divider label="or with email" />

        <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email"
          keyboardType="email-address" textContentType="emailAddress" />
        <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry={!showPassword}
          autoComplete="current-password" textContentType="password" onSubmitEditing={signIn} />
        {flags.showPasswordToggle ? (
          <Pressable accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            onPress={() => setShowPassword((v) => !v)} style={{ alignSelf: 'flex-end', padding: spacing.xs }}>
            <Text style={{ color: colors.accent, fontSize: 15 }}>{showPassword ? 'Hide password' : 'Show password'}</Text>
          </Pressable>
        ) : null}
        <ErrorText>{error}</ErrorText>
        <Button title="Sign in" onPress={signIn} loading={busy} />
        <Pressable accessibilityRole="button" onPress={forgot} style={{ alignSelf: 'center', padding: spacing.sm }}>
          <Text style={{ color: colors.accent, fontSize: 15 }}>Forgot password?</Text>
        </Pressable>

        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          <Text style={{ color: colors.textMuted, fontSize: 15 }}>New here?</Text>
          <Link href="/sign-up" style={{ color: colors.accent, fontSize: 15, fontWeight: '600' }}>
            Create an account
          </Link>
        </View>

        <View style={{ flex: 1 }} />
        <Disclaimer />
      </Screen>
    </SafeAreaView>
  );
}
