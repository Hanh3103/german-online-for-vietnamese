import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const config: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
};

const requiredConfigKeys = ['apiKey', 'authDomain', 'projectId', 'appId'] as const;

export const missingFirebaseConfig = requiredConfigKeys.filter((key) => !config[key]);

export function getFirebaseAuth() {
  if (missingFirebaseConfig.length) {
    throw new Error(`Missing Firebase frontend configuration: ${missingFirebaseConfig.join(', ')}`);
  }
  const app = getApps().some((candidate) => candidate.name === '[DEFAULT]')
    ? getApp()
    : initializeApp(config);
  return getAuth(app);
}
