import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ageFrom } from '@/lib/auth';
import { COUNTRIES, countryName, flag } from '@/lib/countries';
import { GENRES } from '@/lib/genres';
import { colors, radius, spacing } from '@/lib/theme';
import { Button, Chip, ErrorText, Label, SelectField, TextField, styles as ui } from './ui';

export type ProfileValues = {
  first_name: string;
  last_name: string;
  date_of_birth: string; // YYYY-MM-DD
  country_code: string;
  nickname: string;
};

// Users must be 13 or older. This keeps the app clear of the extra legal rules for collecting data
// from younger children (COPPA in the US, GDPR-K in the EU).
export const MIN_AGE = 13;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
  'November', 'December'];
const FIRST_YEAR = 1900;

// True when YYYY-MM-DD is a real calendar date (rejects 31 April, 29 February in non-leap years, …).
const isRealDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

export function validateProfile(v: ProfileValues) {
  const e: Partial<Record<keyof ProfileValues, string>> = {};
  if (!v.first_name.trim()) e.first_name = 'Enter your first name';
  if (!v.last_name.trim()) e.last_name = 'Enter your last name';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date_of_birth)) e.date_of_birth = 'Choose your day, month and year of birth';
  else if (!isRealDate(v.date_of_birth)) e.date_of_birth = "That date doesn't exist, check the day";
  else if (ageFrom(v.date_of_birth) < MIN_AGE) e.date_of_birth = `You need to be at least ${MIN_AGE} to use Movie Minigames`;
  else if (ageFrom(v.date_of_birth) > 120) e.date_of_birth = 'Check the year';
  if (!v.country_code) e.country_code = 'Choose your country';
  if (!/^[A-Za-z0-9_.-]{3,24}$/.test(v.nickname)) e.nickname = '3-24 characters: letters, numbers, _ . -';
  return e;
}

// Shown whenever a save fails for a reason we can't explain better (offline, server down).
export const SAVE_FAILED = "Couldn't save your changes. Check your connection and try again.";

export function ProfileForm({ initial, submitLabel, onSubmit }: {
  initial: ProfileValues;
  submitLabel: string;
  onSubmit: (v: ProfileValues) => Promise<string | null>; // returns an error message, or null when saved
}) {
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof ProfileValues, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [countryOpen, setCountryOpen] = useState(false);
  const set = (k: keyof ProfileValues) => (val: string) => setV((p) => ({ ...p, [k]: val }));

  const submit = async () => {
    const e = validateProfile(v);
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length) return;
    setSaving(true);
    let err: string | null;
    try {
      err = await onSubmit({ ...v, first_name: v.first_name.trim(), last_name: v.last_name.trim(), nickname: v.nickname.trim() });
    } catch {
      err = SAVE_FAILED;
    }
    setSaving(false);
    if (err === 'nickname_taken') setErrors({ nickname: 'That nickname is taken, try another' });
    else if (err) setFormError(err);
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <TextField label="First name" value={v.first_name} onChangeText={set('first_name')} textContentType="givenName"
        autoComplete="given-name" error={errors.first_name} />
      <TextField label="Last name" value={v.last_name} onChangeText={set('last_name')} textContentType="familyName"
        autoComplete="family-name" error={errors.last_name} />
      <DateField value={v.date_of_birth} onChange={set('date_of_birth')} error={errors.date_of_birth} />
      <SelectField label="Country" placeholder="Choose your country"
        value={v.country_code ? `${flag(v.country_code)}  ${countryName(v.country_code)}` : null}
        onPress={() => setCountryOpen(true)} error={errors.country_code} />
      <TextField label="Nickname" value={v.nickname} onChangeText={set('nickname')} autoCapitalize="none" autoCorrect={false}
        textContentType="nickname" placeholder="Shown on leaderboards" error={errors.nickname} />
      <ErrorText>{formError}</ErrorText>
      <Button title={submitLabel} onPress={submit} loading={saving} />
      <OptionSheet visible={countryOpen} title="Country" searchable options={COUNTRY_OPTIONS}
        onClose={() => setCountryOpen(false)} onPick={(c) => { set('country_code')(c); setCountryOpen(false); }} />
    </View>
  );
}

const COUNTRY_OPTIONS = COUNTRIES.map(([code, name]) => ({ value: code, label: name, icon: flag(code) }));
const DAY_OPTIONS = Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1).padStart(2, '0'), label: String(i + 1) }));
const MONTH_OPTIONS = MONTHS.map((name, i) => ({ value: String(i + 1).padStart(2, '0'), label: name }));

type DatePart = 'day' | 'month' | 'year';

// Date of birth as three dropdowns: day 1-31, month January-December, year from this year back to 1900.
// It reports YYYY-MM-DD once all three are chosen, and an empty string until then.
function DateField({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: string }) {
  const [initYear = '', initMonth = '', initDay = ''] = value ? value.split('-') : [];
  const [parts, setParts] = useState({ day: initDay, month: initMonth, year: initYear });
  const [open, setOpen] = useState<DatePart | null>(null);

  const yearOptions = useMemo(() => {
    const now = new Date().getFullYear();
    return Array.from({ length: now - FIRST_YEAR + 1 }, (_, i) => ({ value: String(now - i), label: String(now - i) }));
  }, []);
  const options = { day: DAY_OPTIONS, month: MONTH_OPTIONS, year: yearOptions };
  const titles = { day: 'Day', month: 'Month', year: 'Year' };

  const pick = (part: DatePart, val: string) => {
    const next = { ...parts, [part]: val };
    setParts(next);
    setOpen(null);
    onChange(next.day && next.month && next.year ? `${next.year}-${next.month}-${next.day}` : '');
  };

  const box = (part: DatePart, flex: number) => {
    const label = options[part].find((o) => o.value === parts[part])?.label;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${titles[part]} of birth: ${label ?? 'not chosen'}`}
        onPress={() => setOpen(part)}
        style={[ui.input, ui.select, { flex }, error ? { borderColor: colors.danger } : null]}>
        <Text style={{ color: label ? colors.text : colors.textFaint, fontSize: 16, flexShrink: 1 }} numberOfLines={1}>
          {label ?? titles[part]}
        </Text>
        <Text style={{ color: colors.textFaint }}>▾</Text>
      </Pressable>
    );
  };

  return (
    <View style={{ gap: spacing.xs }}>
      <Label>Date of birth</Label>
      <View style={styles.dateRow}>
        {box('day', 1)}
        {box('month', 2)}
        {box('year', 1.3)}
      </View>
      {error ? <Text style={ui.fieldError}>{error}</Text> : null}
      <OptionSheet visible={open !== null} title={open ? titles[open] : ''} options={open ? options[open] : []}
        selected={open ? parts[open] : undefined} onClose={() => setOpen(null)} onPick={(val) => open && pick(open, val)} />
    </View>
  );
}

type Option = { value: string; label: string; icon?: string };

// A full-screen list to pick one option from (country, day, month, year).
function OptionSheet({ visible, title, options, selected, searchable, onClose, onPick }: {
  visible: boolean; title: string; options: Option[]; selected?: string; searchable?: boolean;
  onClose: () => void; onPick: (value: string) => void;
}) {
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? options.filter((o) => o.label.toLowerCase().includes(s) || o.value.toLowerCase() === s) : options;
  }, [q, options]);
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>{title}</Text>
          <Pressable accessibilityRole="button" onPress={onClose} hitSlop={12}>
            <Text style={{ color: colors.accent, fontSize: 17 }}>Cancel</Text>
          </Pressable>
        </View>
        {searchable ? (
          <TextInput value={q} onChangeText={setQ} placeholder="Search" placeholderTextColor={colors.textFaint}
            keyboardAppearance="dark" autoCorrect={false} style={styles.search} accessibilityLabel={`Search ${title.toLowerCase()}`} />
        ) : null}
        <FlatList
          data={list}
          keyExtractor={(o) => o.value}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" accessibilityState={{ selected: item.value === selected }}
              onPress={() => onPick(item.value)}
              style={({ pressed }) => [styles.optionRow, (pressed || item.value === selected) && { backgroundColor: colors.surface }]}>
              {item.icon ? <Text style={{ fontSize: 22 }}>{item.icon}</Text> : null}
              <Text style={{ color: colors.text, fontSize: 17, flex: 1 }}>{item.label}</Text>
              {item.value === selected ? <Text style={{ color: colors.accent, fontSize: 17 }}>✓</Text> : null}
            </Pressable>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}

export function GenrePicker({ selected, onChange }: { selected: number[]; onChange: (ids: number[]) => void }) {
  const toggle = (id: number) => onChange(selected.includes(id) ? selected.filter((g) => g !== id) : [...selected, id]);
  return (
    <View style={styles.genres}>
      {GENRES.map((g) => (
        <Chip key={g.id} label={g.name} selected={selected.includes(g.id)} onPress={() => toggle(g.id)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dateRow: { flexDirection: 'row', gap: spacing.sm },
  sheetHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.lg,
  },
  sheetTitle: { color: colors.text, fontSize: 20, fontWeight: '700' },
  search: {
    marginHorizontal: spacing.lg, marginBottom: spacing.sm, minHeight: 40, borderRadius: radius.sm,
    backgroundColor: colors.surface, color: colors.text, paddingHorizontal: spacing.md, fontSize: 16,
  },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, minHeight: 48 },
  genres: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
