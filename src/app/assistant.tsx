import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  BorderRadius,
  MaxContentWidth,
  Shadows,
  Spacing,
  Typography,
} from '@/constants/theme';
import { useAssessment } from '@/context/assessment-context';
import { useAuth } from '@/context/auth-context';
import { getMockTopicById } from '@/data/mockTopics';
import { useTheme } from '@/hooks/use-theme';
import { chatWithAgent, GenAISource } from '@/services/api';

export default function AssistantScreen() {
  const router = useRouter();
  const theme = useTheme();
  const [inputText, setInputText] = useState('');

  const { currentTopicId, result } = useAssessment();
  const { user } = useAuth();
  const topicId = getMockTopicById(currentTopicId).id;

  type ChatMessage = {
    id: number;
    sender: 'agent' | 'user';
    text: string;
    time: string;
    mode?: string;
    sources?: GenAISource[];
    trace?: string[];
    videos?: { video_id: string; title: string; channel: string; thumbnail: string; duration: string; url: string }[];
    searchUrl?: string | null;
  };

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      sender: 'agent',
      text: "Hello! I am your AI Learning Agent. I answer from your course material using RAG, route your question to the right agent (tutor, quiz or planner), and adapt to your level. What would you like to explore?",
      time: 'Just now',
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [showTrace, setShowTrace] = useState<number | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  const sendMessage = async (override?: string) => {
    const text = (override ?? inputText).trim();
    if (!text || isLoading) return;
    const userMsg: ChatMessage = { id: Date.now(), sender: 'user', text, time: 'Just now' };
    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsLoading(true);
    try {
      const res = await chatWithAgent({
        message: text,
        session_id: user?.id ?? 'mobile-session',
        topic_id: topicId,
        level: 'Beginner',
        last_score: result?.overallScore,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'agent',
          text: res.answer,
          time: 'Just now',
          mode: res.mode,
          sources: res.sources,
          trace: res.trace,
          videos: res.videos,
          searchUrl: res.search_url,
        },
      ]);
    } catch (_e) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'agent',
          text: 'I could not reach the AI backend right now. Please wait a moment and try again.',
          time: 'Just now',
          mode: 'error',
        },
      ]);
    } finally {
      setIsLoading(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          <View style={styles.container}>
            {/* Header info */}
            <View
              style={[
                styles.agentBanner,
                { backgroundColor: theme.card, borderColor: theme.cardBorder },
              ]}>
              <View style={[styles.agentAvatar, { backgroundColor: theme.primaryLight }]}>
                <Text style={styles.agentAvatarEmoji}>🤖</Text>
              </View>
              <View style={styles.agentBannerText}>
                <Text style={[styles.agentName, { color: theme.text }]}>
                  Adaptive Learning Agent
                </Text>
                <Text style={[styles.agentRole, { color: theme.success }]}>
                  ● Active Tutor & Dynamic Curriculum Engine
                </Text>
              </View>
            </View>

            {/* Chat Bubble Thread */}
            <View style={styles.chatThread}>
              {messages.map((msg) => {
                const isAgent = msg.sender === 'agent';
                return (
                  <View
                    key={msg.id}
                    style={[
                      styles.messageRow,
                      isAgent ? styles.messageRowLeft : styles.messageRowRight,
                    ]}>
                    <View
                      style={[
                        styles.messageBubble,
                        isAgent
                          ? {
                              backgroundColor: theme.card,
                              borderColor: theme.cardBorder,
                              borderWidth: 1,
                              ...Shadows.card,
                            }
                          : {
                              backgroundColor: theme.primary,
                            },
                      ]}>
                      <Text
                        style={[
                          styles.messageText,
                          { color: isAgent ? theme.text : '#FFFFFF' },
                        ]}>
                        {msg.text}
                      </Text>
                      {isAgent && msg.videos && msg.videos.length > 0 && (
                        <View style={styles.videoList}>
                          {msg.videos.map((v) => (
                            <Pressable
                              key={v.video_id}
                              onPress={() => Linking.openURL(v.url)}
                              style={[styles.videoCard, { borderColor: theme.cardBorder, backgroundColor: theme.background }]}
                              accessibilityRole="link"
                              accessibilityLabel={`Watch ${v.title} on YouTube`}>
                              {v.thumbnail ? <Image source={{ uri: v.thumbnail }} style={styles.videoThumb} /> : null}
                              <View style={styles.videoInfo}>
                                <Text numberOfLines={2} style={[styles.videoTitle, { color: theme.text }]}>
                                  ▶ {v.title}
                                </Text>
                                <Text style={[styles.sourceItem, { color: theme.textMuted }]}>
                                  {v.channel}
                                  {v.duration ? ` · ${v.duration}` : ''}
                                </Text>
                              </View>
                            </Pressable>
                          ))}
                        </View>
                      )}
                      {isAgent && msg.mode === 'link' && msg.searchUrl && (
                        <Pressable onPress={() => Linking.openURL(msg.searchUrl as string)} accessibilityRole="link">
                          <Text style={[styles.modeBadge, { color: theme.primary }]}>▶ Open YouTube search</Text>
                        </Pressable>
                      )}
                      {isAgent && msg.sources && msg.sources.length > 0 && (
                        <View style={styles.sourcesBox}>
                          <Text style={[styles.sourcesLabel, { color: theme.textSecondary }]}>
                            📚 Sources
                          </Text>
                          {msg.sources.map((src) => (
                            <Text key={src.index} style={[styles.sourceItem, { color: theme.textMuted }]}>
                              [{src.index}] {src.title}
                            </Text>
                          ))}
                        </View>
                      )}
                      {isAgent && msg.mode && (
                        <Pressable onPress={() => setShowTrace(showTrace === msg.id ? null : msg.id)}>
                          <Text style={[styles.modeBadge, { color: msg.mode === 'llm' ? theme.success : theme.warning }]}>
                            {msg.mode === 'llm'
                              ? '✨ Gemini + RAG'
                              : msg.mode === 'offline'
                              ? '📴 Offline mode (retrieval only)'
                              : msg.mode === 'youtube'
                              ? '▶ YouTube videos'
                              : msg.mode === 'link'
                              ? '▶ YouTube search link'
                              : msg.mode === 'error'
                              ? '⚠️ Backend offline'
                              : `⚙️ ${msg.mode}`}
                            {msg.trace ? '  · tap for agent trace' : ''}
                          </Text>
                          {showTrace === msg.id && msg.trace && (
                            <Text style={[styles.traceText, { color: theme.textMuted }]}>
                              {msg.trace.join('  →  ')}
                            </Text>
                          )}
                        </Pressable>
                      )}
                      <Text
                        style={[
                          styles.timeText,
                          { color: isAgent ? theme.textMuted : 'rgba(255,255,255,0.7)' },
                        ]}>
                        {msg.time}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            {isLoading && (
              <Text style={[styles.sourceItem, { color: theme.textSecondary, marginBottom: Spacing.three }]}>
                🤖 Agent is thinking (retrieving sources, generating answer)...
              </Text>
            )}

            {/* Suggested Prompts */}
            <Text style={[styles.suggestedLabel, { color: theme.textSecondary }]}>
              Suggested Questions
            </Text>
            <View style={styles.suggestedContainer}>
              {[
                'Explain cosine similarity simply',
                'What is RAG and why use it?',
                'Show me a video on RAG',
                'Quiz me on SQL joins',
                'What should I study next?',
              ].map((prompt, idx) => (
                <Pressable
                  key={idx}
                  onPress={() => sendMessage(prompt)}
                  style={({ pressed }) => [
                    styles.promptChip,
                    {
                      backgroundColor: theme.backgroundElement,
                      borderColor: theme.cardBorder,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityLabel={prompt}>
                  <Text style={[styles.promptText, { color: theme.primary }]}>
                    💡 {prompt}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </ScrollView>

        {/* Input Bar Mockup */}
        <View
          style={[
            styles.inputBar,
            { backgroundColor: theme.card, borderTopColor: theme.cardBorder },
          ]}>
          <TextInput
            value={inputText}
            onChangeText={setInputText}
            placeholder="Ask your AI tutor anything..."
            placeholderTextColor={theme.textMuted}
            onSubmitEditing={() => sendMessage()}
            returnKeyType="send"
            style={[
              styles.input,
              {
                backgroundColor: theme.backgroundElement,
                color: theme.text,
                borderColor: theme.cardBorder,
              },
            ]}
          />
          <Pressable
            onPress={() => sendMessage()}
            style={({ pressed }) => [
              styles.sendBtn,
              { backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 },
            ]}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Send Question">
            <Text style={styles.sendBtnText}>↑</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  videoList: { marginTop: 10, gap: 8 },
  videoCard: { flexDirection: 'row', gap: 10, borderWidth: 1, borderRadius: 12, padding: 8, alignItems: 'center' },
  videoThumb: { width: 96, height: 54, borderRadius: 8, backgroundColor: '#000' },
  videoInfo: { flex: 1, gap: 2 },
  videoTitle: { fontSize: 15, fontWeight: '700', lineHeight: 20 },
  sourcesBox: { marginTop: 10, gap: 2 },
  sourcesLabel: { fontSize: 14, fontWeight: '700' },
  sourceItem: { fontSize: 14, lineHeight: 20 },
  modeBadge: { fontSize: 13, fontWeight: '700', marginTop: 8 },
  traceText: { fontSize: 12, lineHeight: 18, marginTop: 4 },
  safeArea: {
    flex: 1,
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.four,
    alignItems: 'center',
    paddingBottom: Spacing.six,
  },
  container: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: Spacing.three,
  },
  agentBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.three,
    borderRadius: BorderRadius.card,
    borderWidth: 1,
    gap: Spacing.three,
    ...Shadows.card,
  },
  agentAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  agentAvatarEmoji: {
    fontSize: 26,
  },
  agentBannerText: {
    flex: 1,
  },
  agentName: {
    ...Typography.h3,
    fontSize: 19,
  },
  agentRole: {
    fontSize: 14,
    fontWeight: '700',
  },
  chatThread: {
    gap: Spacing.three,
    marginVertical: Spacing.two,
  },
  messageRow: {
    flexDirection: 'row',
  },
  messageRowLeft: {
    justifyContent: 'flex-start',
  },
  messageRowRight: {
    justifyContent: 'flex-end',
  },
  messageBubble: {
    maxWidth: '85%',
    padding: Spacing.three + 2,
    borderRadius: BorderRadius.card,
    gap: 4,
  },
  messageText: {
    ...Typography.body,
    fontSize: 18,
    lineHeight: 25,
  },
  timeText: {
    fontSize: 13,
    alignSelf: 'flex-end',
    fontWeight: '500',
  },
  suggestedLabel: {
    fontSize: 14,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: Spacing.two,
  },
  suggestedContainer: {
    gap: 8,
  },
  promptChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  promptText: {
    fontSize: 16,
    fontWeight: '600',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderTopWidth: 1,
    gap: Spacing.two,
  },
  input: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 18,
    borderWidth: 1,
    fontSize: 18,
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnText: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '700',
  },
});
