import { getStorage } from 'firebase-admin/storage';

export async function signedAudioUrl(storagePath: string, expiresAt: number): Promise<string> {
  if (!process.env.FIREBASE_STORAGE_BUCKET) {
    throw new Error('FIREBASE_STORAGE_BUCKET is not configured');
  }
  const file = getStorage().bucket().file(storagePath);
  const [exists] = await file.exists();
  if (!exists) throw new Error(`Audio file does not exist: ${storagePath}`);
  const [url] = await file.getSignedUrl({ action: 'read', expires: expiresAt });
  return url;
}

export async function audioDurationSeconds(storagePath: string): Promise<number> {
  const file = getStorage().bucket().file(storagePath);
  const [metadata] = await file.getMetadata();
  const seconds = Number(metadata.metadata?.durationSeconds);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    throw new Error(`Audio file has no valid durationSeconds metadata: ${storagePath}`);
  }
  return Math.ceil(seconds);
}
