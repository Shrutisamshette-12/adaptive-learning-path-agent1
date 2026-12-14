import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LearningPathVisual } from '@/components/learning-path-visual';
import {
  BorderRadius,
  MaxContentWidth,
  Shadows,
  Spacing,
  Typography,
} from '@/constants/theme';
import { useAssessment } from '@/context/assessment-context';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';

const STEPS = [
  { color: '#0A8F84', icon: '🎯', title: 'Choose your goal', desc: 'Pick Data Scientist or AI Engineer.' },
  { color: '#7C3AED', icon: '📝', title: 'Take a quick skill check', desc: 'A short quiz finds your strengths and gaps.' },
  { color: '#E07B00', icon: '🗺️', title: 'Get your personal roadmap', desc: 'Topics are ordered and sized just for you.' },
  { color: '#DB2777', icon: '🤖', title: 'Learn with your AI tutor', desc: 'Ask questions, get lessons and quizzes. The path adapts as you improve.' },
];

export default function WelcomeScreen() {
  const router = useRouter();
  const theme = useTheme();

  const { user, logout } = useAuth();
  const { isAssessmentCompleted } = useAssessment();
  const firstName = user?.name?.split(' ')[0];

  // Logged-out visitors must register first; logged-in students continue where they are
  const handleCreatePath = () =>
    router.push(user ? (isAssessmentCompleted ? '/(tabs)/home' : '/onboarding/goal') : '/register');
  const handleExistingPath = () =>
    router.push(user ? (isAssessmentCompleted ? '/(tabs)/home' : '/onboarding/goal') : '/login');
  const handleLogin = () => router.push('/login');
  const handleSignup = () => router.push('/register');

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}>
        <View style={styles.contentWrapper}>
          {/* ---------- Top navigation bar ---------- */}
          <View style={styles.navBar}>
            <View style={styles.brandRow}>
              <View style={[styles.logoBox, { backgroundColor: theme.primary }]}>
                <Text style={styles.logoText}>A</Text>
              </View>
              <Text style={[styles.brandTitle, { color: theme.text }]}>Adaptive Learning Agent</Text>
            </View>
            <View style={styles.navActions}>
              {user ? (
                <>
                  <Text style={[styles.navHello, { color: theme.text }]}>Hi, {firstName} 👋</Text>
                  <Pressable
                    onPress={() => logout()}
                    style={({ pressed }) => [
                      styles.navLink,
                      { borderColor: theme.cardBorder, backgroundColor: theme.card, opacity: pressed ? 0.85 : 1 },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Log out">
                    <Text style={[styles.navLinkText, { color: theme.textSecondary }]}>Log out</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleExistingPath}
                    style={({ pressed }) => [styles.navLoginBtn, { backgroundColor: theme.primary, opacity: pressed ? 0.9 : 1 }]}
                    accessibilityRole="button"
                    accessibilityLabel="Continue my learning path">
                    <Text style={styles.navLoginText}>{isAssessmentCompleted ? 'Continue Learning' : 'Continue Setup'}</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Pressable
                    onPress={handleLogin}
                    style={({ pressed }) => [
                      styles.navLink,
                      { borderColor: theme.cardBorder, backgroundColor: theme.card, opacity: pressed ? 0.85 : 1 },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Log in">
                    <Text style={[styles.navLinkText, { color: theme.primary }]}>Log in</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleSignup}
                    style={({ pressed }) => [styles.navLoginBtn, { backgroundColor: theme.primary, opacity: pressed ? 0.9 : 1 }]}
                    accessibilityRole="button"
                    accessibilityLabel="Sign up">
                    <Text style={styles.navLoginText}>Sign up</Text>
                  </Pressable>
                </>
              )}
            </View>
          </View>

          {/* ---------- Hero ---------- */}
          <View style={[styles.heroSection, { backgroundColor: theme.primaryLight }]}>
            <View style={[styles.tagPill, { backgroundColor: theme.card }]}>
              <Text style={[styles.tagText, { color: theme.primary }]}>✨ AI-powered personal tutor</Text>
            </View>
            <Text style={[styles.headline, { color: theme.text }]}>
              Learn Smarter.{'\n'}
              <Text style={{ color: theme.primary }}>Grow Faster.</Text>
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Tell us your goal. We test your skills, build a roadmap just for you, and an AI tutor guides every step.
            </Text>

            <Pressable
              onPress={handleCreatePath}
              style={({ pressed }) => [
                styles.primaryButton,
                { backgroundColor: theme.primary, opacity: pressed ? 0.92 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Get started and create my learning path">
              <Text style={styles.primaryButtonText}>
                {user
                  ? isAssessmentCompleted
                    ? 'Continue My Learning Path'
                    : 'Continue Setting Up'
                  : 'Get Started: Create My Account'}
              </Text>
              <Text style={styles.primaryButtonArrow}>→</Text>
            </Pressable>
            <Text style={[styles.hintText, { color: theme.textMuted }]}>
              Free · Takes about 3 minutes · No setup needed
            </Text>
          </View>

          {/* ---------- How it works (the flow) ---------- */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>How it works</Text>
            <Text style={[styles.sectionSub, { color: theme.textSecondary }]}>
              Four simple steps from sign-up to mastery
            </Text>
          </View>

          <View
            style={[styles.stepsCard, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}
            accessible={true}
            accessibilityLabel="How it works: choose goal, skill check, roadmap, AI tutor">
            {STEPS.map((step, i) => (
              <View key={step.title} style={styles.stepRow}>
                <View style={styles.stepRail}>
                  <View style={[styles.stepNumber, { backgroundColor: step.color }]}>
                    <Text style={styles.stepNumberText}>{i + 1}</Text>
                  </View>
                  {i < STEPS.length - 1 && (
                    <View style={[styles.stepLine, { backgroundColor: `${step.color}40` }]} />
                  )}
                </View>
                <View style={styles.stepBody}>
                  <Text style={[styles.stepTitle, { color: theme.text }]}>
                    {step.icon}  {step.title}
                  </Text>
                  <Text style={[styles.stepDesc, { color: theme.textSecondary }]}>{step.desc}</Text>
                </View>
              </View>
            ))}
          </View>

          {/* ---------- Visual ---------- */}
          <View style={styles.visualSection}>
            <LearningPathVisual />
          </View>

          {/* ---------- Benefits ---------- */}
          <View style={[styles.trustCard, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
            {[
              ['Personalized roadmap', 'Curriculum crafted to match your goal and pace'],
              ['AI tutor with sources', 'Answers come from your course material, with citations'],
              ['Adaptive learning', 'Replans automatically: speeds ahead or adds practice where needed'],
            ].map(([title, sub], i, arr) => (
              <View key={title}>
                <View style={styles.benefitItem}>
                  <View style={[styles.checkCircle, { backgroundColor: theme.successLight }]}>
                    <Text style={[styles.checkMark, { color: theme.success }]}>✓</Text>
                  </View>
                  <View style={styles.benefitTextContainer}>
                    <Text style={[styles.benefitTitle, { color: theme.text }]}>{title}</Text>
                    <Text style={[styles.benefitSubtitle, { color: theme.textSecondary }]}>{sub}</Text>
                  </View>
                </View>
                {i < arr.length - 1 && <View style={[styles.benefitDivider, { backgroundColor: theme.cardBorder }]} />}
              </View>
            ))}
          </View>

          {/* ---------- Bottom CTA ---------- */}
          <View style={[styles.ctaBand, { backgroundColor: theme.primaryLight }]}>
            <Text style={[styles.ctaTitle, { color: theme.text }]}>Ready to start learning?</Text>
            <Pressable
              onPress={handleCreatePath}
              style={({ pressed }) => [styles.ctaBtn, { backgroundColor: theme.primary, opacity: pressed ? 0.9 : 1 }]}
              accessibilityRole="button"
              accessibilityLabel="Create my learning path">
              <Text style={styles.ctaBtnText}>{user ? 'Go to My Learning Path →' : 'Create My Account →'}</Text>
            </Pressable>
            <Text style={[styles.ctaSub, { color: theme.textSecondary }]}>
              Already have an account? Use "Log in" at the top.
            </Text>
          </View>

          <Text style={[styles.footerText, { color: theme.textMuted }]}>
            Diagnostic Checks • Real-Time Adaptation • Continuous Mastery
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.four,
  },
  contentWrapper: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },

  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginBottom: Spacing.four,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoBox: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  brandTitle: { fontSize: 19, fontWeight: '800', letterSpacing: -0.2 },
  navActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: Spacing.two, marginLeft: 'auto' },
  navLink: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: BorderRadius.pill, borderWidth: 1 },
  navLinkText: { fontSize: 16, fontWeight: '700' },
  navHello: { fontSize: 16, fontWeight: '600' },
  navLoginBtn: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: BorderRadius.pill },
  navLoginText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },

  heroSection: { alignItems: 'center', marginBottom: Spacing.five, paddingHorizontal: Spacing.three, paddingVertical: Spacing.five, borderRadius: BorderRadius.card },
  tagPill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: BorderRadius.pill, marginBottom: Spacing.three },
  tagText: { fontSize: 15, fontWeight: '700' },
  headline: { ...Typography.hero, textAlign: 'center', marginBottom: Spacing.two },
  subtitle: { ...Typography.body, fontSize: 19, lineHeight: 28, textAlign: 'center', maxWidth: 560, marginBottom: Spacing.four },
  primaryButton: {
    height: 58,
    borderRadius: BorderRadius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.five,
    ...Shadows.primaryBtn,
    gap: 8,
    alignSelf: 'stretch',
    maxWidth: 440,
    width: '100%',
  },
  primaryButtonText: { color: '#FFFFFF', fontSize: 20, fontWeight: '700' },
  primaryButtonArrow: { color: '#FFFFFF', fontSize: 23, fontWeight: '700' },
  hintText: { fontSize: 15, marginTop: Spacing.two, fontWeight: '500' },

  sectionHeader: { alignItems: 'center', marginBottom: Spacing.three },
  sectionTitle: { ...Typography.h1 },
  sectionSub: { ...Typography.subtext, fontSize: 17, marginTop: 4 },
  stepsCard: {
    borderRadius: BorderRadius.card,
    borderWidth: 1,
    paddingVertical: Spacing.four,
    paddingHorizontal: Spacing.four,
    ...Shadows.card,
    marginBottom: Spacing.four,
  },
  stepRow: { flexDirection: 'row', gap: Spacing.three },
  stepRail: { alignItems: 'center', width: 40 },
  stepNumber: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  stepNumberText: { color: '#FFFFFF', fontSize: 19, fontWeight: '800' },
  stepLine: { width: 3, flex: 1, minHeight: 22, marginVertical: 4, borderRadius: 2 },
  stepBody: { flex: 1, paddingBottom: Spacing.three },
  stepTitle: { ...Typography.h3, marginBottom: 2 },
  stepDesc: { ...Typography.subtext, fontSize: 16, lineHeight: 23 },

  visualSection: { marginBottom: Spacing.four },
  trustCard: {
    borderRadius: BorderRadius.card,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.four,
    borderWidth: 1,
    ...Shadows.card,
    marginBottom: Spacing.four,
  },
  benefitItem: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: Spacing.two + 2, gap: Spacing.three },
  checkCircle: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  checkMark: { fontSize: 19, fontWeight: '800' },
  benefitTextContainer: { flex: 1 },
  benefitTitle: { ...Typography.h3, marginBottom: 2 },
  benefitSubtitle: { ...Typography.subtext, fontSize: 16, lineHeight: 23 },
  benefitDivider: { height: 1, width: '100%' },

  ctaBand: { borderRadius: BorderRadius.card, padding: Spacing.four, alignItems: 'center', gap: Spacing.three, marginBottom: Spacing.three },
  ctaTitle: { ...Typography.h2, textAlign: 'center' },
  ctaBtn: { paddingHorizontal: Spacing.five, paddingVertical: 16, borderRadius: BorderRadius.lg },
  ctaBtnText: { color: '#FFFFFF', fontSize: 19, fontWeight: '700' },
  ctaSub: { fontSize: 15, textAlign: 'center' },
  footerText: { fontSize: 15, textAlign: 'center', marginTop: Spacing.two, marginBottom: Spacing.three, fontWeight: '500' },
});
