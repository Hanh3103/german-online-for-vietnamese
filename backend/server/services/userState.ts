import type {
  ContentKind,
  UserContentStateView,
} from '@tiengduc/api-contracts';
import type { UserContentStateDoc } from '../models/content.js';

export function userContentStateId(
  userId: string,
  kind: ContentKind,
  contentId: string
): string {
  return `${userId}_${kind}_${contentId}`;
}

export function progressView(done: number, total: number) {
  return {
    done,
    total,
    percentage: total === 0 ? 0 : Math.round((done / total) * 100),
  };
}

export function deriveContentStatus(
  kind: ContentKind,
  state?: Partial<UserContentStateDoc>,
  hasDraft = false
): UserContentStateDoc['status'] {
  if (kind === 'exam') {
    if (hasDraft) return 'in-progress';
    if (state?.status === 'completed') return 'completed';
    if (state?.status === 'in-progress' || state?.lastScore) return 'in-progress';
    return 'not-started';
  }
  if (state?.status === 'completed') return 'completed';
  if ((state?.progress?.done ?? 0) > 0 || state?.lastBlockIndex !== undefined) {
    return 'in-progress';
  }
  return 'not-started';
}

export function toStateView(
  state?: Partial<UserContentStateDoc>
): UserContentStateView {
  return {
    status: state?.status ?? 'not-started',
    saved: state?.saved === true,
    ...(state?.savedAt ? { savedAt: state.savedAt } : {}),
    ...(state?.progress ? { progress: state.progress } : {}),
    ...(state?.lastScore ? { lastScore: state.lastScore } : {}),
    ...(state?.lastMode ? { lastMode: state.lastMode } : {}),
    ...(typeof state?.lastBlockIndex === 'number' ? { lastBlockIndex: state.lastBlockIndex } : {}),
    ...(state?.doneBlockIds ? { doneBlockIds: state.doneBlockIds } : {}),
  };
}
