import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BorderRadius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';

export default function LoginScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleLogin = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Please enter a valid email address.');
    if (!password) return setError('Please enter your password.');
    setError(null);
    setBusy(true);
    try {
      const { hasProgress } = await login(email, password);
      // Returning students go straight to their dashboard; others finish onboarding first
      router.replace(hasProgress ? '/(tabs)/home' : '/onboarding/goal');
    } catch (e: any) {
      setError(e?.message ?? 'Could not log in.');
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
          <Text style={[styles.title, { color: theme.text }]}>Welcome back</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Log in to continue your learning path.
          </Text>

          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
            <Text style={[styles.label, { color: theme.text }]}>Email</Text>
            <TextInput value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={theme.textMuted} style={inputStyle} autoCapitalize="none" keyboardType="email-address" />

            <Text style={[styles.label, { color: theme.text }]}>Password</Text>
            <TextInput value={password} onChangeText={setPassword} placeholder="Your password" placeholderTextColor={theme.textMuted} style={inputStyle} secureTextEntry={!showPw} autoCapitalize="none" onSubmitEditing={handleLogin} />

            <Pressable onPress={() => setShowPw((v) => !v)} accessibilityRole="button">
              <Text style={[styles.toggle, { color: theme.primary }]}>{showPw ? 'Hide password' : 'Show password'}</Text>
            </Pressable>

            {error && <Text style={[styles.error, { color: theme.error }]}>{error}</Text>}

            <Pressable
              onPress={handleLogin}
              disabled={busy}
              style={({ pressed }) => [styles.primaryBtn, { backgroundColor: theme.primary, opacity: busy ? 0.6 : pressed ? 0.9 : 1 }]}
              accessibilityRole="button"
              accessibilityLabel="Log in">
              <Text style={styles.primaryBtnText}>{busy ? 'Logging in...' : 'Log in'}</Text>
            </Pressable>
          </View>

          <Pressable onPress={() => router.replace('/register')} accessibilityRole="button">
            <Text style={[styles.link, { color: theme.primary }]}>New here? Create an account →</Text>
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
