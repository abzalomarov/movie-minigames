import { router } from 'expo-router';
import { Pressable, Text } from 'react-native';

import { ProfileForm, type ProfileValues } from '@/components/profile-form';
import { Screen, Subtitle } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';

// Registration, step 2: profile details (requirement 2).
export default function Details() {
  const { session, profile, refresh } = useAuth();
  const meta = session?.user.user_metadata ?? {};
  // Prefill from Apple/Google where they shared a name.
  const [first = '', ...rest] = String(meta.full_name ?? meta.name ?? '').split(' ');
  const initial: ProfileValues = profile ?? {
    first_name: meta.given_name ?? first,
    last_name: meta.family_name ?? rest.join(' '),
    date_of_birth: '',
    country_code: '',
    nickname: '',
  };

  const save = async (v: ProfileValues) => {
    const { error } = await supabase.from('profiles').upsert({ id: session!.user.id, ...v });
    if (error) return error.code === '23505' ? 'nickname_taken' : error.message;
    await refresh();
    router.push('/onboarding/genres');
    return null;
  };

  return (
    <Screen>
      <Subtitle>Tell us a little about yourself. Your nickname is the only thing other players see.</Subtitle>
      <ProfileForm initial={initial} submitLabel="Continue" onSubmit={save} />
      <Pressable accessibilityRole="button" onPress={() => supabase.auth.signOut()} style={{ alignSelf: 'center', padding: spacing.sm }}>
        <Text style={{ color: colors.textMuted, fontSize: 15 }}>Sign out</Text>
      </Pressable>
    </Screen>
  );
}
