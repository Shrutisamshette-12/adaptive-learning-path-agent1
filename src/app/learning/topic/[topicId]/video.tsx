import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BorderRadius, MaxContentWidth, Shadows, Spacing, Typography } from '@/constants/theme';
import { getMockTopicById } from '@/data/mockTopics';
import { useTheme } from '@/hooks/use-theme';
import { searchVideos, VideoItem, VideoSearchResult } from '@/services/api';

/**
 * Video explanations from YouTube.
 * Searches YouTube (through our backend) for the current topic, and the student can type any concept
 * to find more videos. On the web the selected video plays inside the page; on phones it opens YouTube.
 */
export default function YouTubeResourceScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { topicId: rawTopicId } = useLocalSearchParams<{ topicId?: string }>();
  const topicId = typeof rawTopicId === 'string' && rawTopicId.trim() ? rawTopicId : 'ds-probability';
  const topic = useMemo(() => getMockTopicById(topicId), [topicId]);

  const [query, setQuery] = useState(`${topic.title} explained`);
  const [result, setResult] = useState<VideoSearchResult | null>(null);
  const [selected, setSelected] = useState<VideoItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = useCallback(async (q: string) => {
    if (q.trim().length < 2) return;
    setLoading(true);
    setError(null);
    try {
      const res = await searchVideos(q.trim(), 5);
      setResult(res);
      setSelected(res.videos[0] ?? null);
    } catch {
      setError('Could not reach the server. Please make sure the backend is running.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runSearch(`${topic.title} explained`);
  }, [topic.title, runSearch]);

  const open = (url: string) => Linking.openURL(url).catch(() => {});

  const player =
    selected && Platform.OS === 'web'
      ? React.createElement('iframe' as any, {
          src: `${selected.embed_url}?rel=0`,
          title: selected.title,
          allow: 'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture',
          allowFullScreen: true,
          style: { width: '100%', aspectRatio: '16 / 9', border: 0, borderRadius: 12, backgroundColor: '#000' },
        })
      : null;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.container}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back">
            <Text style={[styles.back, { color: theme.primary }]}>← Back</Text>
          </Pressable>
          <Text style={[styles.title, { color: theme.text }]}>Video explanations</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Watch YouTube lessons for {topic.title}, or search any concept you want explained.
          </Text>

          <View style={styles.searchRow}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => runSearch(query)}
              placeholder="Search any topic, e.g. backpropagation"
              placeholderTextColor={theme.textMuted}
              returnKeyType="search"
              style={[styles.input, { backgroundColor: theme.card, borderColor: theme.cardBorder, color: theme.text }]}
            />
            <Pressable
              onPress={() => runSearch(query)}
              style={({ pressed }) => [styles.searchBtn, { backgroundColor: theme.primary, opacity: pressed ? 0.9 : 1 }]}
              accessibilityRole="button"
              accessibilityLabel="Search videos">
              <Text style={styles.searchBtnText}>Search</Text>
            </Pressable>
          </View>

          {loading && <Text style={[styles.info, { color: theme.textSecondary }]}>Searching YouTube...</Text>}
          {error && <Text style={[styles.info, { color: theme.error }]}>{error}</Text>}

          {result?.mode === 'link' && !loading && (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
              <Text style={[styles.info, { color: theme.textSecondary }]}>{result.message}</Text>
              <Pressable
                onPress={() => open(result.search_url)}
                style={[styles.ytBtn]}
                accessibilityRole="link"
                accessibilityLabel="Open YouTube search">
                <Text style={styles.ytBtnText}>▶ Open YouTube search</Text>
              </Pressable>
            </View>
          )}

          {result?.mode === 'youtube' && !loading && result.videos.length === 0 && (
            <Text style={[styles.info, { color: theme.textSecondary }]}>No videos found. Try different words.</Text>
          )}

          {selected && !loading && (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
              {player ?? (
                <Pressable onPress={() => open(selected.url)} accessibilityRole="link" accessibilityLabel="Watch on YouTube">
                  <Image source={{ uri: selected.thumbnail }} style={styles.bigThumb} />
                </Pressable>
              )}
              <Text style={[styles.videoTitle, { color: theme.text }]}>{selected.title}</Text>
              <Text style={[styles.meta, { color: theme.textSecondary }]}>
                {selected.channel}
                {selected.duration ? ` · ${selected.duration}` : ''}
              </Text>
              <Pressable onPress={() => open(selected.url)} style={styles.ytBtn} accessibilityRole="link">
                <Text style={styles.ytBtnText}>▶ Watch on YouTube</Text>
              </Pressable>
            </View>
          )}

          {result?.mode === 'youtube' && result.videos.length > 1 && !loading && (
            <>
              <Text style={[styles.section, { color: theme.text }]}>More videos</Text>
              {result.videos.map((v) => (
                <Pressable
                  key={v.video_id}
                  onPress={() => (Platform.OS === 'web' ? setSelected(v) : open(v.url))}
                  style={[
                    styles.row,
                    { backgroundColor: theme.card, borderColor: selected?.video_id === v.video_id ? theme.primary : theme.cardBorder },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Play ${v.title}`}>
                  <Image source={{ uri: v.thumbnail }} style={styles.thumb} />
                  <View style={styles.rowInfo}>
                    <Text numberOfLines={2} style={[styles.rowTitle, { color: theme.text }]}>
                      {v.title}
                    </Text>
                    <Text style={[styles.meta, { color: theme.textSecondary }]}>
                      {v.channel}
                      {v.duration ? ` · ${v.duration}` : ''}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </>
          )}

          <View style={styles.actions}>
            <Pressable
              onPress={() => router.push({ pathname: '/learning/topic/[topicId]/practice', params: { topicId: topic.id } })}
              style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
              accessibilityRole="button">
              <Text style={styles.primaryBtnText}>✏️ Practice This Topic</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push({ pathname: '/learning/topic/[topicId]/quiz', params: { topicId: topic.id } })}
              style={[styles.quizBtn, { backgroundColor: theme.backgroundSelected, borderColor: theme.primary }]}
              accessibilityRole="button">
              <Text style={[styles.quizBtnText, { color: theme.primaryDark }]}>🧠 Take Quiz</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: { padding: Spacing.four, alignItems: 'center' },
  container: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.three },
  back: { fontSize: 17, fontWeight: '700' },
  title: { ...Typography.h1 },
  subtitle: { ...Typography.body },
  searchRow: { flexDirection: 'row', gap: Spacing.two },
  input: { flex: 1, height: 52, borderWidth: 1, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.three, fontSize: 17 },
  searchBtn: { height: 52, paddingHorizontal: Spacing.four, borderRadius: BorderRadius.md, alignItems: 'center', justifyContent: 'center' },
  searchBtnText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  info: { fontSize: 16, lineHeight: 24 },
  card: { borderRadius: BorderRadius.card, borderWidth: 1, padding: Spacing.three, gap: Spacing.two, ...Shadows.card },
  bigThumb: { width: '100%', aspectRatio: 16 / 9, borderRadius: 12, backgroundColor: '#000' },
  videoTitle: { ...Typography.h3 },
  meta: { fontSize: 15 },
  ytBtn: { backgroundColor: '#DC2626', paddingVertical: 14, borderRadius: BorderRadius.md, alignItems: 'center', marginTop: Spacing.one },
  ytBtnText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  section: { ...Typography.h3, marginTop: Spacing.two },
  row: { flexDirection: 'row', gap: Spacing.three, borderWidth: 2, borderRadius: BorderRadius.md, padding: Spacing.two, alignItems: 'center' },
  thumb: { width: 120, height: 68, borderRadius: 8, backgroundColor: '#000' },
  rowInfo: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, fontWeight: '700', lineHeight: 22 },
  actions: { gap: Spacing.two, marginTop: Spacing.three },
  primaryBtn: { paddingVertical: 16, borderRadius: BorderRadius.lg, alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  quizBtn: { paddingVertical: 16, borderRadius: BorderRadius.lg, alignItems: 'center', borderWidth: 2 },
  quizBtnText: { fontSize: 18, fontWeight: '700' },
});
