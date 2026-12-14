import { MOCK_TOPICS, getMockTopicById } from '@/data/mockTopics';
import { getAdaptiveRecommendation as localGetAdaptiveRecommendation } from '@/services/adaptiveService';
import {
  AdaptiveRecommendation,
  LearningTopic,
  TopicProgress,
} from '@/types/learning';

/**
 * Mobile API Client with Graceful Mock Fallback
 * Connects to the FastAPI backend at EXPO_PUBLIC_API_URL or local endpoint.
 * In offline or error states, automatically falls back to local data so the app never hangs or crashes.
 */

const DEFAULT_API_HOST = 'http://127.0.0.1:8000';

function resolveApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (!configured) {
    if (
      typeof window !== 'undefined' &&
      window.location?.hostname &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
    ) {
      console.warn(
        'EXPO_PUBLIC_API_URL is not configured; falling back to local API host.'
      );
    }
    return `${DEFAULT_API_HOST}/api/v1`;
  }
  const cleaned = configured.replace(/\/+$/, '');
  return cleaned.endsWith('/api/v1') ? cleaned : `${cleaned}/api/v1`;
}

export const API_BASE_URL = resolveApiBaseUrl();

const REQUEST_TIMEOUT_MS = 20000;

let isBackendReachable = false;
let lastHealthCheckTime = 0;

/**
 * Internal fetch with timeout protection
 */
async function fetchWithTimeout(url: string, options: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(options.headers || {}),
      },
    });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Check backend health status (/health)
 */
export async function checkBackendHealth(): Promise<{
  online: boolean;
  status: string;
  version?: string;
  database?: string;
}> {
  const rootUrl = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
  try {
    const res = await fetchWithTimeout(`${rootUrl}/health`);
    if (res.ok) {
      const data = await res.json();
      isBackendReachable = true;
      lastHealthCheckTime = Date.now();
      return {
        online: true,
        status: data.status || 'healthy',
        version: data.version,
        database: data.database,
      };
    }
  } catch (_err) {
    // Backend offline or unreachable
  }
  isBackendReachable = false;
  return {
    online: false,
    status: 'offline',
  };
}

/**
 * Returns cached backend reachability status (or checks if expired)
 */
export async function isBackendOnline(): Promise<boolean> {
  if (Date.now() - lastHealthCheckTime < 10000) {
    return isBackendReachable;
  }
  const health = await checkBackendHealth();
  return health.online;
}

/**
 * Fetch learner details by ID
 */
export async function getLearner(learnerId: string) {
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/learners/${learnerId}`);
    if (res.ok) {
      return await res.json();
    }
  } catch (_err) {
    // Offline fallback
  }

  return {
    id: learnerId,
    name: 'Demo Learner',
    email: 'demo@adaptivelearning.ai',
    created_at: new Date().toISOString(),
  };
}

/**
 * Fetch learner profile
 */
export async function getLearnerProfile(learnerId: string) {
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/learners/${learnerId}/profile`);
    if (res.ok) {
      return await res.json();
    }
  } catch (_err) {
    // Offline fallback
  }

  return {
    id: `profile-${learnerId}`,
    user_id: learnerId,
    learning_goal: 'data-scientist',
    current_level: 'Beginner',
  };
}

/**
 * Fetch learning path for a learner
 */
export async function getLearningPath(learnerId: string) {
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/learners/${learnerId}/learning-path`);
    if (res.ok) {
      return await res.json();
    }
  } catch (_err) {
    // Offline fallback
  }

  // Graceful fallback from mock curriculum
  const topics = MOCK_TOPICS.slice(0, 8);
  return {
    learner_id: learnerId,
    goal: 'data-scientist',
    level: 'Beginner',
    total_topics: topics.length,
    completed_topics: 1,
    readiness_score: 65,
    topics: topics.map((t) => ({
      id: t.id,
      title: t.title,
      description: t.description,
      difficulty: t.difficulty,
      estimated_minutes: t.estimatedMinutes,
      path_type: 'data-scientist',
      category: t.category,
    })),
  };
}

/**
 * Fetch list of topics
 */
export async function getTopics(pathType?: string): Promise<LearningTopic[]> {
  try {
    const url = pathType
      ? `${API_BASE_URL}/topics?path_type=${encodeURIComponent(pathType)}`
      : `${API_BASE_URL}/topics`;
    const res = await fetchWithTimeout(url);
    if (res.ok) {
      const liveTopics = await res.json();
      if (Array.isArray(liveTopics) && liveTopics.length > 0) {
        // Merge live topics with mock interactive questions if needed
        return liveTopics.map((lt: any) => {
          const mock = getMockTopicById(lt.id);
          return {
            ...mock,
            id: lt.id,
            title: lt.title || mock.title,
            description: lt.description || mock.description,
            difficulty: lt.difficulty || mock.difficulty,
            estimatedMinutes: lt.estimated_minutes || mock.estimatedMinutes,
          };
        });
      }
    }
  } catch (_err) {
    // Fallback to local topics
  }

  if (pathType === 'ai-engineer') {
    return MOCK_TOPICS.filter((t) => t.category === 'AI Engineering');
  }
  return MOCK_TOPICS.filter((t) => t.category === 'Data Science' || !pathType);
}

/**
 * Fetch a single topic by ID
 */
export async function getTopic(topicId: string): Promise<LearningTopic> {
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/topics/${topicId}`);
    if (res.ok) {
      const liveTopic = await res.json();
      const mock = getMockTopicById(topicId);
      return {
        ...mock,
        id: liveTopic.id,
        title: liveTopic.title || mock.title,
        description: liveTopic.description || mock.description,
        difficulty: liveTopic.difficulty || mock.difficulty,
        estimatedMinutes: liveTopic.estimated_minutes || mock.estimatedMinutes,
      };
    }
  } catch (_err) {
    // Fallback to local topic
  }

  return getMockTopicById(topicId);
}

/**
 * Fetch resources for a topic
 */
export async function getTopicResources(topicId: string) {
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/topics/${topicId}/resources`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return data;
      }
    }
  } catch (_err) {
    // Fallback to mock topic resources
  }

  const topic = getMockTopicById(topicId);
  return topic.youtubeResources.map((yt) => ({
    id: yt.id,
    topic_id: topicId,
    resource_type: 'YOUTUBE',
    title: yt.title,
    description: yt.description,
    url: yt.url,
    duration: yt.duration,
    difficulty: yt.difficulty,
  }));
}

/**
 * Get learner progress records
 */
export async function getLearnerProgress(learnerId: string): Promise<TopicProgress[]> {
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/learners/${learnerId}/progress`);
    if (res.ok) {
      const data = await res.json();
      return data.map((p: any) => ({
        topicId: p.topic_id,
        progress: p.progress,
        bestScore: p.best_score,
        attempts: p.attempts,
        status: p.status,
      }));
    }
  } catch (_err) {
    // Fallback
  }

  return [
    {
      topicId: 'ds-python',
      progress: 100,
      bestScore: 90,
      attempts: 1,
      status: 'mastered',
    },
    {
      topicId: 'ds-probability',
      progress: 50,
      bestScore: 0,
      attempts: 0,
      status: 'in-progress',
    },
  ];
}

/**
 * Submit quiz attempt and obtain adaptive status
 */
export async function submitQuizAttempt(
  learnerId: string,
  payload: {
    topic_id: string;
    score: number;
    total_questions?: number;
    correct_answers?: number;
  }
) {
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/learners/${learnerId}/quiz-attempts`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (_err) {
    // Fallback to local adaptive processing
  }

  const localRec = localGetAdaptiveRecommendation(payload.score);
  return {
    id: `qa-${Date.now()}`,
    user_id: learnerId,
    topic_id: payload.topic_id,
    score: payload.score,
    total_questions: payload.total_questions || 5,
    correct_answers: payload.correct_answers || Math.round((payload.score / 100) * 5),
    adaptive_status: localRec.status,
    created_at: new Date().toISOString(),
  };
}

/**
 * Get adaptive recommendation
 */
export async function getAdaptiveRecommendation(
  score: number
): Promise<AdaptiveRecommendation> {
  try {
    const res = await fetchWithTimeout(
      `${API_BASE_URL}/adaptive/recommendation?score=${encodeURIComponent(score)}`
    );
    if (res.ok) {
      const data = await res.json();
      const localRec = localGetAdaptiveRecommendation(score);
      return {
        ...localRec,
        status: data.status,
        score: data.score,
        message: data.message || localRec.message,
        recommendedResources: data.recommended_resources || localRec.recommendedResources,
      };
    }
  } catch (_err) {
    // Fallback to local rule engine
  }

  return localGetAdaptiveRecommendation(score);
}

/* ------------------------------------------------------------------ */
/* Generative AI endpoints (Gemini + RAG + LangGraph agents)           */
/* LLM calls are slower than normal REST calls, so they get 45 s.      */
/* ------------------------------------------------------------------ */
const GENAI_TIMEOUT_MS = 45000;

export type GenAISource = { index: number; topic_id: string; title: string; snippet: string };
export type GenAIChatResult = {
  answer: string;
  intent: string;
  mode: 'llm' | 'offline' | 'rules' | 'canned' | 'guardrail';
  sources: GenAISource[];
  blocked: boolean;
  trace: string[];
  videos?: { video_id: string; title: string; channel: string; thumbnail: string; duration: string; url: string; embed_url?: string }[];
  search_url?: string | null;
};
export type GenAIExplainResult = {
  topic_id: string;
  explanation: string;
  mode: 'llm' | 'offline';
  sources: GenAISource[];
};
export type GenAIStatus = {
  llm_enabled: boolean;
  model: string;
  embeddings: string;
  rag_chunks: number;
  last_error?: string | null;
  concepts: string[];
};

async function genaiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GENAI_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE_URL}/genai${path}`, {
      ...init,
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`GenAI request failed: ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timeoutId);
  }
}

export function getGenAIStatus(): Promise<GenAIStatus> {
  return genaiRequest<GenAIStatus>('/status');
}

export function chatWithAgent(body: {
  message: string;
  session_id: string;
  topic_id?: string;
  level?: string;
  last_score?: number;
}): Promise<GenAIChatResult> {
  return genaiRequest<GenAIChatResult>('/chat', { method: 'POST', body: JSON.stringify(body) });
}

export function generateExplanation(body: {
  topic_id: string;
  level?: string;
  last_score?: number;
}): Promise<GenAIExplainResult> {
  return genaiRequest<GenAIExplainResult>('/explain', { method: 'POST', body: JSON.stringify(body) });
}

/* ---- AI assessment analysis ---- */
export type AssessmentAnalysis = {
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  headline: string;
  summary: string;
  strengths: string[];
  gaps: { skill: string; advice: string }[];
  why_roadmap: string;
  first_steps: string[];
  mode: 'llm' | 'offline';
  sources: GenAISource[];
};

export function analyzeAssessment(body: {
  goal_id: string;
  goal_title: string;
  overall_score: number;
  skills: { skill: string; percentage: number; correct: number; total: number }[];
  start_topic?: string;
}): Promise<AssessmentAnalysis> {
  return genaiRequest<AssessmentAnalysis>('/analyze-assessment', { method: 'POST', body: JSON.stringify(body) });
}

/* ---- YouTube video explanations (through our backend; the YouTube key stays on the server) ---- */
export type VideoItem = {
  video_id: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration: string;
  published?: string;
  url: string;
  embed_url: string;
};
export type VideoSearchResult = {
  mode: 'youtube' | 'link';
  query: string;
  videos: VideoItem[];
  search_url: string;
  message: string;
};

export async function searchVideos(query: string, maxResults = 4): Promise<VideoSearchResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(
      `${API_BASE_URL}/videos/search?q=${encodeURIComponent(query)}&max_results=${maxResults}`,
      { signal: controller.signal, headers: { Accept: 'application/json' } }
    );
    if (!res.ok) throw new Error(`Video search failed: ${res.status}`);
    return (await res.json()) as VideoSearchResult;
  } finally {
    clearTimeout(timer);
  }
}
