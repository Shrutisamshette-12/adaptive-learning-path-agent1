import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BorderRadius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';

export default function RegisterScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleRegister = async () => {
    if (name.trim().length < 2) return setError('Please enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Please enter a valid email address.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setError(null);
    setBusy(true);
    try {
      await register(name, email, password);
      router.replace('/onboarding/goal'); // new students start by choosing a goal
    } catch (e: any) {
      setError(e?.message ?? 'Could not create your account.');
    } finally {
      setBusy(false);
    }
  };

  const inputStyle = [styles.input, { backgroundColor: theme.background, borderColor: theme.cardBorder, color: theme.text }];

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.wrapper}>
          <Pressable onPress={() => router.replace('/')} accessibilityRole="button" accessibilityLabel="Back to welcome">
            <Text style={[styles.back, { color: theme.primary }]}>← Back</Text>
          </Pressable>

          <View style={[styles.logoBox, { backgroundColor: theme.primary }]}>
            <Text style={styles.logoText}>A</Text>
          </View>
          <Text style={[styles.title, { color: theme.text }]}>Create your account</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Step 1 of 4 · Your progress is saved to your account.
          </Text>

          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
            <Text style={[styles.label, { color: theme.text }]}>Full name</Text>
            <TextInput value={name} onChangeText={setName} placeholder="e.g. Gauri" placeholderTextColor={theme.textMuted} style={inputStyle} autoCapitalize="words" />

            <Text style={[styles.label, { color: theme.text }]}>Email</Text>
            <TextInput value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={theme.textMuted} style={inputStyle} autoCapitalize="none" keyboardType="email-address" />

            <Text style={[styles.label, { color: theme.text }]}>Password (min 8 characters)</Text>
            <TextInput value={password} onChangeText={setPassword} placeholder="Create a password" placeholderTextColor={theme.textMuted} style={inputStyle} secureTextEntry={!showPw} autoCapitalize="none" />

            <Text style={[styles.label, { color: theme.text }]}>Confirm password</Text>
            <TextInput value={confirm} onChangeText={setConfirm} placeholder="Re-enter password" placeholderTextColor={theme.textMuted} style={inputStyle} secureTextEntry={!showPw} autoCapitalize="none" onSubmitEditing={handleRegister} />

            <Pressable onPress={() => setShowPw((v) => !v)} accessibilityRole="button">
              <Text style={[styles.toggle, { color: theme.primary }]}>{showPw ? 'Hide passwords' : 'Show passwords'}</Text>
            </Pressable>

            {error && <Text style={[styles.error, { color: theme.error }]}>{error}</Text>}

            <Pressable
              onPress={handleRegister}
              disabled={busy}
              style={({ pressed }) => [styles.primaryBtn, { backgroundColor: theme.primary, opacity: busy ? 0.6 : pressed ? 0.9 : 1 }]}
              accessibilityRole="button"
              accessibilityLabel="Create account">
              <Text style={styles.primaryBtnText}>{busy ? 'Creating account...' : 'Create account'}</Text>
            </Pressable>
          </View>

          <Pressable onPress={() => router.replace('/login')} accessibilityRole="button">
            <Text style={[styles.link, { color: theme.primary }]}>Already have an account? Log in →</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scroll: { flexGrow: 1, alignItems: 'center', padding: Spacing.four },
  wrapper: { width: '100%', maxWidth: 480, alignSelf: 'center', gap: Spacing.three },
  back: { fontSize: 17, fontWeight: '700' },
  logoBox: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  logoText: { color: '#FFFFFF', fontSize: 30, fontWeight: '800' },
  title: { ...Typography.h1, textAlign: 'center' },
  subtitle: { ...Typography.body, textAlign: 'center' },
  card: { borderRadius: BorderRadius.card, borderWidth: 1, padding: Spacing.four, gap: Spacing.two, ...Shadows.card },
  label: { fontSize: 16, fontWeight: '700', marginTop: Spacing.one },
  input: { height: 52, borderWidth: 1, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.three, fontSize: 17 },
  toggle: { fontSize: 15, fontWeight: '700', marginTop: Spacing.one },
  error: { fontSize: 15, fontWeight: '600' },
  primaryBtn: { height: 54, borderRadius: BorderRadius.lg, alignItems: 'center', justifyContent: 'center', marginTop: Spacing.three, ...Shadows.primaryBtn },
  primaryBtnText: { color: '#FFFFFF', fontSize: 19, fontWeight: '700' },
  link: { fontSize: 17, fontWeight: '700', textAlign: 'center', marginTop: Spacing.two },
});
