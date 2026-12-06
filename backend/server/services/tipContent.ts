import type { CatalogBase, TipDoc } from '@tiengduc/api-contracts';
import type { AnswerKeysDoc, TipContentDoc } from '../models/content.js';
import { getCatalogItem, readDocument } from './catalogCache.js';

export function asTip(value: CatalogBase): TipDoc {
  return value as TipDoc;
}

export async function loadTip(tipId: string): Promise<TipDoc | undefined> {
  const value = await getCatalogItem('tip', tipId);
  return value ? asTip(value) : undefined;
}

export async function loadTipBundle(tipId: string) {
  const [tip, content, keys] = await Promise.all([
    loadTip(tipId),
    readDocument('tipps_content', tipId),
    readDocument('tipps_keys', tipId),
  ]);
  if (!tip || !content) return undefined;
  return {
    tip,
    content: content as TipContentDoc,
    keys: (keys ?? { contentId: tipId, version: tip.version, keys: {} }) as AnswerKeysDoc,
  };
}
