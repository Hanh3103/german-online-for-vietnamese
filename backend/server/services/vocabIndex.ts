import { db } from '../firebase.js';
import type { VocabEntry } from '@tiengduc/api-contracts';
import type { VocabEntryDoc } from '../models/content.js';

const TTL_MS = 120_000;
let cached: { expiresAt: number; entries: VocabEntryDoc[] } | undefined;

async function loadVocabEntries(): Promise<VocabEntryDoc[]> {
  if (cached && cached.expiresAt > Date.now()) return cached.entries;
  const snapshot = await db.collection('vocab_entries').get();
  const entries = snapshot.docs.map(
    (doc) => ({ ...doc.data(), id: doc.id }) as VocabEntryDoc
  );
  cached = { expiresAt: Date.now() + TTL_MS, entries };
  return entries;
}

export async function getVocabEntries(): Promise<VocabEntry[]> {
  const entries = await loadVocabEntries();
  return entries
    .filter((entry) => !entry.deprecated)
    .map(({ deprecated: _deprecated, ...entry }) => entry);
}

export function invalidateVocabIndex(): void {
  cached = undefined;
}

function normalize(value: string): string {
  return value.normalize('NFC').trim().toLocaleLowerCase('de-DE');
}

export async function searchVocab(query: string, limit: number) {
  const needle = normalize(query);
  if (!needle) return [];
  const entries = await getVocabEntries();
  const results: {
    entry: VocabEntry;
    matchType: 'form' | 'lemma-prefix' | 'meaning';
  }[] = [];

  for (const entry of entries) {
    const forms = [entry.lemma, ...entry.forms].map(normalize);
    if (forms.some((form) => form === needle)) {
      results.push({ entry, matchType: 'form' });
      continue;
    }
    if (normalize(entry.lemma).startsWith(needle)) {
      results.push({ entry, matchType: 'lemma-prefix' });
      continue;
    }
    if (Object.values(entry.meaning).some((meaning) => normalize(meaning).includes(needle))) {
      results.push({ entry, matchType: 'meaning' });
    }
  }
  return results.slice(0, Math.max(1, Math.min(20, limit)));
}
