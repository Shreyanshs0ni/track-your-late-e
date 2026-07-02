import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage } from 'zustand/middleware';

// Persistence backend for Zustand stores.
//
// M1–M2 use AsyncStorage so everything runs in Expo Go. At M4 (Android widget)
// the active-timer blob moves to react-native-mmkv, which is synchronous and
// readable from the headless widget task. Keeping it behind this module means
// only this file changes.
export const persistStorage = createJSONStorage(() => AsyncStorage);
