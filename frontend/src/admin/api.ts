import type { ExamDoc, LessonDoc, TipDoc } from '@tiengduc/api-contracts';
import { apiRequest } from '../lib/api';
import type { AdminBundle, AdminCatalogItem, AdminKind } from './types';

const collectionFor: Record<AdminKind, string> = {
  exam: 'exams',
  lesson: 'lessons',
  tip: 'tipps',
};

export function listAdminContent(kind: AdminKind): Promise<AdminCatalogItem[]> {
  return apiRequest<AdminCatalogItem[]>(`/api/admin/${collectionFor[kind]}`);
}

export function getAdminBundle(kind: AdminKind, contentId: string): Promise<AdminBundle> {
  return apiRequest<AdminBundle>(
    `/api/admin/${collectionFor[kind]}/${encodeURIComponent(contentId)}`
  );
}

/** Validates (and normalizes) a bundle without writing anything. */
export function validateAdminBundle(kind: AdminKind, raw: unknown): Promise<AdminBundle> {
  return apiRequest<AdminBundle>(`/api/admin/${collectionFor[kind]}/validate`, {
    method: 'POST',
    body: JSON.stringify(raw),
  });
}

export function setAdminPublished(
  kind: AdminKind,
  contentId: string,
  isPublished: boolean
): Promise<ExamDoc | LessonDoc | TipDoc> {
  return apiRequest<ExamDoc | LessonDoc | TipDoc>(
    `/api/admin/${collectionFor[kind]}/${encodeURIComponent(contentId)}/publish`,
    { method: 'PATCH', body: JSON.stringify({ isPublished }) }
  );
}

/**
 * Creates a bundle when `existingVersion` is undefined; otherwise updates it,
 * bumping the version so the server-side "version must increase" rule holds.
 */
export async function saveAdminBundle(
  kind: AdminKind,
  bundle: AdminBundle,
  existingVersion?: number
): Promise<ExamDoc | LessonDoc | TipDoc> {
  const collection = collectionFor[kind];
  if (existingVersion === undefined) {
    return apiRequest<ExamDoc | LessonDoc | TipDoc>(`/api/admin/${collection}`, {
      method: 'POST',
      body: JSON.stringify(bundle),
    });
  }

  const targetVersion = Math.max(existingVersion + 1, bundle.catalog.version);
  const payload: AdminBundle =
    targetVersion === bundle.catalog.version
      ? bundle
      : ({
          ...bundle,
          catalog: { ...bundle.catalog, version: targetVersion },
          content: { ...bundle.content, version: targetVersion },
          keys: { ...bundle.keys, version: targetVersion },
        } as AdminBundle);

  return apiRequest<ExamDoc | LessonDoc | TipDoc>(
    `/api/admin/${collection}/${encodeURIComponent(bundle.catalog.id)}`,
    { method: 'PUT', body: JSON.stringify(payload) }
  );
}

export function deleteAdminContent(kind: AdminKind, contentId: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(
    `/api/admin/${collectionFor[kind]}/${encodeURIComponent(contentId)}`,
    { method: 'DELETE' }
  );
}
