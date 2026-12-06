import type { DocumentData } from 'firebase-admin/firestore';
import { db } from '../firebase.js';
import type { CatalogBase, ContentKind, LessonDoc, ExamDoc, TipDoc } from '@tiengduc/api-contracts';

const TTL_MS = 120_000;
type CacheEntry = { expiresAt: number; items: (CatalogBase & Record<string, unknown>)[] };
const cache = new Map<ContentKind, CacheEntry>();

const collectionFor: Record<ContentKind, string> = {
  exam: 'exams',
  lesson: 'lessons',
  tip: 'tipps',
};

function asCatalogItem(id: string, data: DocumentData, kind: ContentKind) {
  return { ...data, id, kind } as CatalogBase & Record<string, unknown>;
}

export function getCatalog(kind: 'exam'): Promise<(ExamDoc & Record<string, unknown>)[]>;
export function getCatalog(kind: 'lesson'): Promise<(LessonDoc & Record<string, unknown>)[]>;
export function getCatalog(kind: 'tip'): Promise<(TipDoc & Record<string, unknown>)[]>;
export function getCatalog(kind: ContentKind): Promise<(CatalogBase & Record<string, unknown>)[]>;
export async function getCatalog(kind: ContentKind) {
  const now = Date.now();
  const current = cache.get(kind);
  if (current && current.expiresAt > now) return current.items;
  const snapshot = await db.collection(collectionFor[kind]).get();
  const items = snapshot.docs.map((doc) => asCatalogItem(doc.id, doc.data(), kind));
  cache.set(kind, { expiresAt: now + TTL_MS, items });
  return items;
}

export async function getCatalogItem(kind: ContentKind, id: string) {
  const items = await getCatalog(kind);
  return items.find((item) => item.id === id);
}

export function invalidateCatalog(kind?: ContentKind) {
  if (kind) cache.delete(kind);
  else cache.clear();
}

export async function readDocument(collection: string, id: string) {
  const snapshot = await db.collection(collection).doc(id).get();
  return snapshot.exists ? snapshot.data() : undefined;
}
