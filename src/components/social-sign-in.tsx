import * as AppleAuthentication from 'expo-apple-authentication';
import { makeRedirectUri } from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { createSessionFromUrl } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { spacing } from '@/lib/theme';
import { Button, ErrorText } from './ui';

WebBrowser.maybeCompleteAuthSession();

// Google and Apple sign-in. Both create the account on first use, so the same buttons
// serve sign-up and sign-in.
export function SocialSignIn() {
  const [busy, setBusy] = useState<'google' | 'apple' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'ios') AppleAuthentication.isAvailableAsync().then(setAppleAvailable);
  }, []);

  const google = async () => {
    setError(null);
    setBusy('google');
    try {
      const redirectTo = makeRedirectUri();
      const { data, error: e } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (e) throw e;
      const res = await WebBrowser.openAuthSessionAsync(data.url ?? '', redirectTo);
      if (res.type === 'success') await createSessionFromUrl(res.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Google sign-in failed');
    } finally {
      setBusy(null);
    }
  };

  const apple = async () => {
    setError(null);
    setBusy('apple');
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (!credential.identityToken) throw new Error('Apple did not return an identity token');
      const { error: e } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken });
      if (e) throw e;
      // Apple shares the name only on the very first sign-in. Keep it so the details form can prefill it.
      if (credential.fullName?.givenName || credential.fullName?.familyName) {
        await supabase.auth.updateUser({
          data: { given_name: credential.fullName.givenName, family_name: credential.fullName.familyName },
        });
      }
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code !== 'ERR_REQUEST_CANCELED') setError(e instanceof Error ? e.message : 'Apple sign-in failed');
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{ gap: spacing.md }}>
      {appleAvailable ? (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
          cornerRadius={12}
          style={{ height: 50 }}
          onPress={apple}
        />
      ) : null}
      <Button title="Continue with Google" variant="secondary" onPress={google} loading={busy === 'google'}
        disabled={busy !== null} icon={<GoogleG />} />
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

// A plain "G" mark. The multicolour Google logo would need Google's brand assets and their usage rules.
function GoogleG() {
  return <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800' }}>G</Text>;
}
