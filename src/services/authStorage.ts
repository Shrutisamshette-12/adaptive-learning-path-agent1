import { Platform } from 'react-native';

/**
 * Stores the login token.
 * - Web: localStorage, so the student stays logged in after refreshing the page.
 * - Native: memory only (lasts until the app is closed). For production, swap in expo-secure-store.
 */
const KEY = 'adaptive_learning_token';
let memoryToken: string | null = null;

export async function getToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return window.localStorage.getItem(KEY);
    } catch {
      return memoryToken;
    }
  }
  return memoryToken;
}

export async function setToken(token: string): Promise<void> {
  memoryToken = token;
  if (Platform.OS === 'web') {
    try {
      window.localStorage.setItem(KEY, token);
    } catch {
      /* ignore storage errors */
    }
  }
}

export async function clearToken(): Promise<void> {
  memoryToken = null;
  if (Platform.OS === 'web') {
    try {
      window.localStorage.removeItem(KEY);
    } catch {
      /* ignore storage errors */
    }
  }
}
