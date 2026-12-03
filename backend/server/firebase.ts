import dotenv from 'dotenv';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';

// Load the repository-level .env.server before reading Firebase env vars.
dotenv.config({ path: path.resolve(process.cwd(), '..', '.env.server') });

// Prevent re-initializing on hot-reload
if (!getApps().length) {
  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  const storageBucket = process.env.FIREBASE_STORAGE_BUCKET;

  if (serviceAccountPath) {
    // Optional: service account JSON file resolved from the repository root
    const resolvedPath = path.resolve(process.cwd(), '..', serviceAccountPath);
    const serviceAccount = JSON.parse(readFileSync(resolvedPath, 'utf-8'));
    initializeApp({
      credential: cert(serviceAccount),
      ...(storageBucket ? { storageBucket } : {}),
    });
  } else {
    // Development & Cloud Run: Application Default Credentials + explicit projectId
    initializeApp({
      projectId: process.env.FIREBASE_PROJECT_ID,
      ...(storageBucket ? { storageBucket } : {}),
    });
  }
}

export const db = getFirestore();
export const auth = getAuth();
