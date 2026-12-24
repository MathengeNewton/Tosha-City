import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

function webGet(key) {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function webSet(key, value) {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // Ignore quota / private-mode failures; the session stays in memory.
  }
}

function webDelete(key) {
  try {
    globalThis.localStorage?.removeItem(key);
  } catch {
    // Ignore storage failures on web preview.
  }
}

export async function getItem(key) {
  if (Platform.OS === 'web') return webGet(key);
  return SecureStore.getItemAsync(key);
}

export async function setItem(key, value) {
  if (Platform.OS === 'web') {
    webSet(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export async function deleteItem(key) {
  if (Platform.OS === 'web') {
    webDelete(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}
