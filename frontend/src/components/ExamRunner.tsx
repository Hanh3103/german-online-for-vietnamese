import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Clock, Eye, EyeOff, Loader2, Send, Volume2 } from 'lucide-react';
import type {
  ContentMode,
  ProductiveResponse,
  ExamContentDoc,
  ExamFrontendView,
  ExamItem,
  VocabEntry,
} from '@tiengduc/api-contracts';
import type { VocabItem } from '../types';
import {
  checkExamAnswer,
  getApiToken,
  getExamTranscripts,
  saveExamDraft,
  saveCustomVocabulary,
  saveVocabulary,
  searchVocabulary,
  startExam,
  submitExam,
} from '../lib/api';
import { WordLookupModal, type WordLookupData } from './WordLookupModal';

interface ExamRunnerProps {
  exam: ExamFrontendView;
  content: ExamContentDoc;
  draft: Record<string, unknown> | null;
  glossary: Record<string, VocabEntry>;
  mode: ContentMode;
  onExit: () => void;
  onCompleted: (response: Awaited<ReturnType<typeof submitExam>>) => void;
  onSaveVocab?: (vocab: Omit<VocabItem, 'id'>) => void;
  onShowToast: (message: string) => void;
  /** Renders the runner without persisting drafts, submissions, or vocabulary. */
  preview?: boolean;
  /** Transcripts supplied by the caller (used by preview to avoid a content lookup). */
  transcripts?: Record<string, { body: string }>;
  /** Overrides server-side answer checking (used by preview). */
  onCheckAnswer?: (itemId: string, answer: string) => Promise<CheckResult>;
  /** Label for each part tab. Defaults to "Passage N". */
  partLabel?: (part: ExamContentDoc['parts'][number], index: number) => string;
  /** When set, only these item ids are shown (used for "retry wrong/unanswered"). */
  onlyItemIds?: string[];
  /** Disables draft autosave/start persistence side effects (used for retry sessions). */
  disablePersistence?: boolean;
  /** Custom submit handler (used for local retry sessions). */
  onSubmit?: (data: {
    mode: ContentMode;
    answers: Record<string, string>;
    responses: Record<string, ProductiveResponse>;
    timeSpentSeconds: number;
  }) => Promise<Awaited<ReturnType<typeof submitExam>>>;
}

type FlatItem = { item: ExamItem; partIndex: number };
type CheckResult = { correct: boolean; correctAnswer?: string; explanation?: { vi: string } };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringMap(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
  );
}

function vocabItem(entry: VocabEntry): Omit<VocabItem, 'id'> {
  const article = entry.article === 'der' || entry.article === 'die' || entry.article === 'das'
    ? entry.article
    : '';
  return {
    entryId: entry.id,
    word: `${article ? `${article} ` : ''}${entry.lemma}`,
    article,
    plural: entry.plural ?? '',
    meaningVi: entry.meaning.vi,
    exampleDe: entry.examples[0]?.de ?? '',
    exampleVi: entry.examples[0]?.vi ?? '',
    level: entry.level.toUpperCase() as VocabItem['level'],
    topic: entry.topics[0] ?? 'Chung',
    bookmarked: true,
  };
}

function getSelectionOffset(container: HTMLElement, range: Range) {
  const pre = range.cloneRange();
  pre.selectNodeContents(container);
  pre.setEnd(range.startContainer, range.startOffset);
  const start = pre.toString().length;
  const selected = range.toString().length;
  return { start, end: start + selected };
}

function renderHighlightedText(text: string, highlights: Array<{ start: number; end: number; color: string }>) {
  if (!highlights.length) return text;
  const sorted = [...highlights].sort((a, b) => a.start - b.start || a.end - b.end);
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  sorted.forEach((h, idx) => {
    const start = Math.max(cursor, Math.min(h.start, text.length));
    const end = Math.max(start, Math.min(h.end, text.length));
    if (start > cursor) parts.push(text.slice(cursor, start));
    if (end > start) {
      parts.push(
        <mark
          key={`${idx}-${start}-${end}`}
          style={{
            backgroundColor: 'transparent',
            color: 'inherit',
            textDecorationLine: 'underline',
            textDecorationColor: h.color,
            textDecorationThickness: '2px',
            textUnderlineOffset: '3px',
          }}
        >
          {text.slice(start, end)}
        </mark>
      );
    }
    cursor = Math.max(cursor, end);
  });
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}

function isItemAnswered(
  item: ExamItem,
  answers: Record<string, string>,
  responses: Record<string, ProductiveResponse>
) {
  if (item.type === 'writing' || item.type === 'speaking') {
    const text = responses[item.id]?.text;
    return typeof text === 'string' && text.trim().length > 0;
  }
  const value = answers[item.id];
  return typeof value === 'string' && value.trim().length > 0;
}

export const ExamRunner: React.FC<ExamRunnerProps> = ({
  exam,
  content,
  draft,
  glossary,
  mode,
  onExit,
  onCompleted,
  onSaveVocab,
  onShowToast,
  preview = false,
  transcripts: providedTranscripts,
  onCheckAnswer,
  partLabel,
  onlyItemIds,
  disablePersistence = false,
  onSubmit,
}) => {
  const flatItems = useMemo<FlatItem[]>(
    () => {
      const all = content.parts.flatMap((part, partIndex) => part.items.map((item) => ({ item, partIndex })));
      if (!onlyItemIds || onlyItemIds.length === 0) return all;
      const allowed = new Set(onlyItemIds);
      return all.filter((entry) => allowed.has(entry.item.id));
    },
    [content, onlyItemIds]
  );
  const initialAnswers = stringMap(draft?.answers);
  const initialResponses = isRecord(draft?.responses)
    ? draft.responses as Record<string, ProductiveResponse>
    : {};
  const [answers, setAnswers] = useState(initialAnswers);
  const [responses, setResponses] = useState(initialResponses);
  const [index, setIndex] = useState(
    typeof draft?.currentItemIndex === 'number' ? Math.min(draft.currentItemIndex, Math.max(0, flatItems.length - 1)) : 0
  );
  const [secondsRemaining, setSecondsRemaining] = useState(
    typeof draft?.secondsRemaining === 'number' ? draft.secondsRemaining : exam.durationMinutes * 60
  );
  const [audioPlays, setAudioPlays] = useState(
    isRecord(draft?.audioPlays)
      ? Object.fromEntries(Object.entries(draft.audioPlays).filter((entry): entry is [string, number] => typeof entry[1] === 'number'))
      : {}
  );
  const [checked, setChecked] = useState<Record<string, CheckResult>>({});
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [error, setError] = useState('');
  const [transcripts, setTranscripts] = useState<Record<string, { body: string }>>({});
  const [showTranscripts, setShowTranscripts] = useState(false);
  const [lookupEntry, setLookupEntry] = useState<VocabEntry | null>(null);
  const [lookupFallback, setLookupFallback] = useState<{ lemma: string; meaningVi: string } | null>(null);
  const [lookupData, setLookupData] = useState<WordLookupData | null>(null);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [isLookupSaved, setIsLookupSaved] = useState(false);
  const [lookupAnchor, setLookupAnchor] = useState<{ top: number; left: number; width: number; height: number; bottom: number; right: number } | null>(null);
  const [textHighlights, setTextHighlights] = useState<Array<{ id: string; stimulusId: string; start: number; end: number; color: string }>>(
    Array.isArray((draft as any)?.highlights)
      ? ((draft as any).highlights as Array<any>).filter((h) => h && typeof h.stimulusId === 'string' && typeof h.start === 'number' && typeof h.end === 'number' && typeof h.color === 'string')
      : []
  );
  const selectionRangeRef = useRef<Range | null>(null);
  const stimulusRef = useRef<HTMLElement | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const submittedRef = useRef(false);
  const startedAtRef = useRef(
    typeof draft?.startedAt === 'string' ? Date.parse(draft.startedAt) : Date.now()
  );
  // Practice mode has no countdown, so track active time explicitly. Counting
  // wall-clock from startedAt would include the whole gap between sessions when
  // a draft is resumed on a later day.
  const secondsSpentRef = useRef(
    typeof draft?.secondsSpent === 'number' ? draft.secondsSpent : 0
  );

  const active = flatItems[index];
  const part = active ? content.parts[active.partIndex] : undefined;
  const item = active?.item;
  const activePartIndex = active?.partIndex ?? 0;

  const goToPart = (partIndex: number) => {
    const target = flatItems.findIndex((entry) => entry.partIndex === partIndex);
    if (target >= 0) setIndex(target);
  };
  const stimulus = item?.stimulusId
    ? part?.stimuli.find((candidate) => candidate.id === item.stimulusId)
    : part?.stimuli.find((candidate) => candidate.type === 'text') ?? part?.stimuli[0];
  const timed = mode === 'timed';
  const sequential = exam.navigation === 'sequential';
  const unansweredCount = flatItems.filter((entry) => !isItemAnswered(entry.item, answers, responses)).length;
  const getPartLabel = (partDoc: ExamContentDoc['parts'][number], partIndex: number) =>
    partLabel ? partLabel(partDoc, partIndex) : `Passage ${partIndex + 1}`;
  const partProgress = content.parts.map((partDoc, partIndex) => {
    const total = partDoc.items.length;
    const answered = partDoc.items.filter((it) => isItemAnswered(it, answers, responses)).length;
    return { partIndex, part: partDoc, answered, total, label: getPartLabel(partDoc, partIndex) };
  });

  const handleExitRequest = () => {
    if (preview || submitted || isSubmitting || disablePersistence) {
      onExit();
      return;
    }
    setShowExitConfirm(true);
  };

  const handleExitSave = async () => {
    setIsExiting(true);
    setError('');
    try {
      await persistDraft();
      setShowExitConfirm(false);
      onExit();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể lưu tiến trình.');
    } finally {
      setIsExiting(false);
    }
  };

  const handleExitDiscard = async () => {
    setIsExiting(true);
    setError('');
    try {
      if (!disablePersistence && await getApiToken()) {
        await startExam(exam.id, mode, { forceNew: true });
      }
      setShowExitConfirm(false);
      onExit();
    } catch (reason) {
      // If discard/reset fails, still allow leaving; the saved draft can be resumed.
      console.error('Failed to discard exam draft', reason);
      setShowExitConfirm(false);
      onExit();
    } finally {
      setIsExiting(false);
    }
  };

  const persistDraft = async () => {
    if (disablePersistence) return false;
    if (!await getApiToken()) return false;
    const activePartIndex = active?.partIndex ?? 0;
    await saveExamDraft(exam.id, {
      mode,
      answers,
      responses,
      activePartIndex,
      currentItemIndex: index,
      secondsRemaining: timed ? secondsRemaining : null,
      ...(timed ? {} : { secondsSpent: Math.floor(secondsSpentRef.current) }),
      audioPlays,
      highlights: textHighlights,
      startedAt: new Date(startedAtRef.current).toISOString(),
    });
    return true;
  };

  const finish = async () => {
    if (preview) return;
    if (submittedRef.current || isSubmitting) return;
    submittedRef.current = true;
    setShowSubmitConfirm(false);
    setIsSubmitting(true);
    setError('');
    try {
      const timeSpentSeconds = timed
        ? Math.max(0, exam.durationMinutes * 60 - secondsRemaining)
        : Math.max(0, Math.floor(secondsSpentRef.current));
      const payload = {
        mode,
        answers,
        responses,
        timeSpentSeconds,
      };
      const response = onSubmit ? await onSubmit(payload) : await submitExam(exam.id, payload);
      setSubmitted(true);
      onCompleted(response);
    } catch (reason) {
      submittedRef.current = false;
      const message = reason instanceof Error ? reason.message : 'Không thể nộp bài.';
      setError(message);
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    if (!timed || submitted || isSubmitting) return;
    const timer = window.setInterval(() => {
      setSecondsRemaining((value) => {
        if (value <= 1) {
          window.clearInterval(timer);
          void finish();
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [timed, submitted, isSubmitting, secondsRemaining]);

  useEffect(() => {
    if (timed || preview || submitted || isSubmitting) return;
    const timer = window.setInterval(() => {
      secondsSpentRef.current += 1;
    }, 1000);
    return () => window.clearInterval(timer);
  }, [timed, preview, submitted, isSubmitting]);

  useEffect(() => {
    if (preview || disablePersistence) return;
    let activeEffect = true;
    const timer = window.setTimeout(async () => {
      try {
        await persistDraft();
      } catch (reason) {
        if (activeEffect) {
          setError(reason instanceof Error ? reason.message : 'Không thể lưu tiến trình.');
        }
      }
    }, 1000);
    return () => {
      activeEffect = false;
      window.clearTimeout(timer);
    };
  }, [exam.id, mode, answers, responses, index, secondsRemaining, audioPlays, active?.partIndex, timed, preview, textHighlights, disablePersistence]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [stimulus?.id]);

  const changeAnswer = (value: string) => {
    if (!item) return;
    setAnswers((previous) => ({ ...previous, [item.id]: value }));
    setChecked((previous) => {
      const next = { ...previous };
      delete next[item.id];
      return next;
    });
  };

  const checkAnswer = async () => {
    if (!item) return;
    try {
      const result = onCheckAnswer
        ? await onCheckAnswer(item.id, answers[item.id] ?? '')
        : await checkExamAnswer(exam.id, item.id, answers[item.id] ?? '');
      setChecked((previous) => ({ ...previous, [item.id]: result }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể kiểm tra đáp án.');
    }
  };

  const showTranscript = async () => {
    if (providedTranscripts) {
      setTranscripts(providedTranscripts);
      setShowTranscripts(true);
      return;
    }
    try {
      const result = await getExamTranscripts(exam.id);
      setTranscripts(result.transcripts);
      setShowTranscripts(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể tải transcript.');
    }
  };

  const lookupSelection = async () => {
    if (preview) return;
    const selection = window.getSelection();
    const selected = selection?.toString().trim();
    if (!selected || selected.length > 100) return;
    const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null;
    const rect = range?.getBoundingClientRect();
    selectionRangeRef.current = range;
    setLookupAnchor(rect ? { top: rect.top, left: rect.left, width: rect.width, height: rect.height, bottom: rect.bottom, right: rect.right } : null);

    // Timed mode: highlight only, no meaning lookup.
    if (timed) {
      setLookupEntry(null);
      setLookupFallback(null);
      setLookupData({ word: selected, level: 'B1' as WordLookupData['level'], meaningVi: 'Tra nghĩa chỉ khả dụng ở chế độ Luyện tập tự do.' });
      setIsLookupSaved(false);
      setLookupOpen(true);
      return;
    }

    const normalized = selected.toLocaleLowerCase();
    const fromGlossary = Object.values(glossary).find((entry) =>
      [entry.lemma, ...entry.forms].some((form) => form.toLocaleLowerCase() === normalized)
    );
    try {
      const found = fromGlossary
        ? { entry: fromGlossary, saved: false }
        : (await searchVocabulary(selected, 1)).results[0];
      if (found) {
        setLookupEntry(found.entry);
        setLookupFallback(null);
        setLookupData({
          word: found.entry.lemma,
          ...(found.entry.article ? { article: found.entry.article as WordLookupData['article'] } : {}),
          level: found.entry.level.toUpperCase() as WordLookupData['level'],
          meaningVi: found.entry.meaning.vi,
          exampleDe: found.entry.examples[0]?.de,
          exampleVi: found.entry.examples[0]?.vi,
        });
        setIsLookupSaved(found.saved === true);
        setLookupOpen(true);
        return;
      }

      const res = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(selected)}&langpair=de|vi`);
      const data = res.ok ? await res.json() : null;
      const meaningVi = data?.responseData?.translatedText?.trim();
      const usableMeaning = meaningVi && meaningVi.toLowerCase() !== selected.toLowerCase() && !meaningVi.toUpperCase().includes('MYMEMORY WARNING')
        ? meaningVi
        : `Chưa có nghĩa tự động cho "${selected}".`;

      setLookupEntry(null);
      setLookupFallback({ lemma: selected, meaningVi: usableMeaning });
      setLookupData({
        word: selected,
        level: 'B1',
        meaningVi: usableMeaning,
      });
      setIsLookupSaved(false);
      setLookupOpen(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể tra từ.');
    }
  };

  const saveLookup = async (itemToSave: Omit<VocabItem, 'id'>) => {
    if (preview) return;
    try {
      if (lookupEntry) {
        if (await getApiToken()) {
          await saveVocabulary(lookupEntry.id, {
            kind: 'exam',
            contentId: exam.id,
            stimulusId: stimulus?.id,
            sentence: lookupEntry.lemma,
          });
        } else {
          const key = 'tiengduc.guestVocabulary';
          const current = JSON.parse(localStorage.getItem(key) ?? '[]') as { id: string; vocab: Omit<VocabItem, 'id'> }[];
          if (!current.some((entry) => entry.id === lookupEntry.id)) {
            localStorage.setItem(key, JSON.stringify([{ id: lookupEntry.id, vocab: itemToSave }, ...current]));
          }
        }
      } else if (lookupFallback) {
        if (await getApiToken()) {
          await saveCustomVocabulary({
            lemma: lookupFallback.lemma,
            meaningVi: lookupFallback.meaningVi,
            source: {
              kind: 'exam',
              contentId: exam.id,
              ...(stimulus?.id ? { stimulusId: stimulus.id } : {}),
              sentence: lookupFallback.lemma,
            },
          });
        } else {
          const key = 'tiengduc.guestVocabulary';
          const current = JSON.parse(localStorage.getItem(key) ?? '[]') as { id: string; vocab: Omit<VocabItem, 'id'> }[];
          const id = `custom_${lookupFallback.lemma.toLocaleLowerCase('de-DE').replace(/[^a-z0-9äöüß]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'word'}`;
          if (!current.some((entry) => entry.id === id)) {
            localStorage.setItem(key, JSON.stringify([{ id, vocab: itemToSave }, ...current]));
          }
        }
      } else {
        return;
      }
      onSaveVocab?.(itemToSave);
      setIsLookupSaved(true);
      onShowToast('Đã lưu từ vào sổ từ vựng.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể lưu từ vựng.');
    }
  };

  const applyHighlight = (color: string) => {
    const range = selectionRangeRef.current;
    const container = stimulusRef.current;
    if (!range || !container || !stimulus) return;
    try {
      if (!container.contains(range.commonAncestorContainer)) return;
      const { start, end } = getSelectionOffset(container, range);
      if (end <= start) return;
      setTextHighlights((prev) => [
        ...prev.filter((h) => !(h.stimulusId === stimulus.id && start < h.end && end > h.start)),
        { id: `hl-${Date.now()}`, stimulusId: stimulus.id, start, end, color },
      ]);
    } catch {
      // ignore invalid selection ranges
    }
    window.getSelection()?.removeAllRanges();
  };

  const playAudio = async () => {
    if (!stimulus || stimulus.type !== 'audio' || !audioRef.current) return;
    const count = audioPlays[stimulus.id] ?? 0;
    if (timed && count >= stimulus.maxPlays) {
      onShowToast(`Bạn đã dùng hết ${stimulus.maxPlays} lượt nghe.`);
      return;
    }
    if (timed) setAudioPlays((previous) => ({ ...previous, [stimulus.id]: count + 1 }));
    try {
      await audioRef.current.play();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể phát audio.');
    }
  };

  const formatTime = (seconds: number) =>
    `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;

  if (!item || !part) {
    return (
      <div className="min-h-screen bg-[#030014] p-8 text-[#f4f0ff]">
        <p>Đề thi chưa có câu hỏi.</p>
        <button type="button" onClick={onExit} className="mt-4 underline">Quay lại</button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-void)] text-[var(--color-lilac-white)]">
      <div className="sticky top-0 z-30">
        <header className="flex items-center gap-3 border-b border-[color:var(--color-lavender)]/20 bg-[var(--color-midnight)] px-4 py-3">
          <button
            type="button"
            onClick={handleExitRequest}
            className="inline-flex shrink-0 items-center gap-2 text-sm text-[var(--color-ash)] transition-colors hover:text-[var(--color-lilac-white)]"
          >
            <ArrowLeft className="h-4 w-4" /> Rời bài
          </button>

          <div className="min-w-0 flex-1 text-center">
            <h1 className="truncate text-sm font-bold text-[var(--color-lilac-white)]">{exam.title}</h1>
            <p className="text-xs text-[var(--color-ash)]">Câu {index + 1}/{flatItems.length}</p>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-3">
            {timed ? (
              <span className="inline-flex items-center gap-2 font-mono text-sm text-[var(--color-lilac-white)]">
                <Clock className="h-4 w-4 text-[var(--color-lavender)]" /> {formatTime(secondsRemaining)}
              </span>
            ) : (
              <span className="hidden text-xs text-[var(--color-lavender)] sm:inline">Luyện tập</span>
            )}

            {preview ? (
              <button
                type="button"
                onClick={onExit}
                className="inline-flex items-center gap-2 rounded-lg border border-[color:var(--color-lavender)]/35 bg-[var(--color-indigo-elevated)] px-3 py-2 text-sm font-semibold text-[var(--color-lilac-white)] transition-colors hover:bg-[var(--color-iris)]/20"
              >
                <Check className="h-4 w-4" />
                <span className="hidden sm:inline">Kết thúc xem trước</span>
              </button>
            ) : !submitted ? (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowSubmitConfirm(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-iris)] px-4 py-2 text-sm font-bold text-[var(--color-lilac-white)] shadow-[0_0_16px_color-mix(in_srgb,var(--color-iris)_35%,transparent)] transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Nộp bài
              </button>
            ) : (
              <span className="text-sm font-semibold text-[var(--color-lavender)]">Đã nộp</span>
            )}
          </div>
        </header>

        {content.parts.length > 1 && (
          <nav
            aria-label="Exam parts"
            className="border-b border-[color:var(--color-lavender)]/20 bg-[var(--color-midnight)]/95 px-4 py-3 backdrop-blur"
          >
            <div className="mx-auto flex max-w-6xl items-center gap-3 overflow-x-auto">
              {partProgress.map(({ partIndex, answered, total, label }) => {
                const isActive = partIndex === activePartIndex;
                return (
                  <button
                    key={partIndex}
                    type="button"
                    onClick={() => goToPart(partIndex)}
                    aria-current={isActive ? 'true' : undefined}
                    className={`min-w-[120px] rounded-xl border-2 px-5 py-2.5 text-center transition-colors ${
                      isActive
                        ? 'border-[var(--color-lavender)] bg-[var(--color-iris)]/15 shadow-[0_0_0_1px_var(--color-lavender)]'
                        : 'border-[color:var(--color-lavender)]/25 bg-[var(--color-indigo-elevated)]/40 hover:border-[color:var(--color-lavender)]/50'
                    }`}
                  >
                    <div className="text-sm font-bold text-[var(--color-lilac-white)]">
                      {label}
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--color-ash)]">
                      {answered}/{total}
                    </div>
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </div>

      <main className="mx-auto grid max-w-6xl gap-5 p-4 md:grid-cols-2 md:p-8">
        <section
          onMouseUp={() => void lookupSelection()}
          className="rounded-2xl border border-[#9382ff]/20 bg-[#060317] p-5"
        >
          <p className="mb-3 text-xs font-bold uppercase tracking-wider text-[#9382ff]">
            Teil {part.number} · {part.title}
          </p>
          <p className="mb-4 text-sm text-[#c8bfff]">{part.instructions}</p>
          {stimulus?.type === 'text' && (
            <article ref={stimulusRef as React.RefObject<HTMLElement>} className="whitespace-pre-wrap text-base leading-8 text-[#f4f0ff]">
              {renderHighlightedText(stimulus.body, textHighlights.filter((h) => h.stimulusId === stimulus.id))}
            </article>
          )}
          {stimulus?.type === 'audio' && (
            <div className="space-y-3">
              <audio ref={audioRef} src={stimulus.url} preload="metadata" />
              <button type="button" onClick={() => void playAudio()} className="inline-flex items-center gap-2 rounded-lg bg-[#5046e4] px-4 py-2 text-sm font-bold">
                <Volume2 className="h-4 w-4" /> Phát audio
              </button>
              {timed && <span className="ml-3 text-xs text-[#a8a6b7]">{audioPlays[stimulus.id] ?? 0}/{stimulus.maxPlays} lượt</span>}
              {!timed && <audio src={stimulus.url} controls className="w-full" />}
              {!timed && (
                <button type="button" onClick={() => void showTranscript()} className="inline-flex items-center gap-1 text-xs text-[#c8bfff]">
                  {showTranscripts ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  {showTranscripts ? 'Ẩn transcript' : 'Hiện transcript'}
                </button>
              )}
              {showTranscripts && Object.values(transcripts).map((transcript, transcriptIndex) => (
                <p key={transcriptIndex} className="whitespace-pre-wrap text-sm leading-7 text-[#a8a6b7]">{transcript.body}</p>
              ))}
            </div>
          )}
        </section>

        <section
          onMouseUp={() => void lookupSelection()}
          className="rounded-2xl border border-[#9382ff]/20 bg-[#060317] p-5"
        >
          <p className="text-xs text-[#9382ff]">Aufgabe {item.number}</p>
          <h2 className="mt-2 text-lg font-bold">{item.prompt}</h2>
          <div className="mt-5 space-y-3">
            {item.type === 'multiple-choice' && item.options.map((option) => (
              <label key={option.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#9382ff]/20 bg-[#10093a]/50 p-3">
                <input type="radio" name={item.id} checked={answers[item.id] === option.id} onChange={() => changeAnswer(option.id)} />
                <span><strong className="mr-2">{option.label}</strong>{option.text}</span>
              </label>
            ))}
            {item.type === 'true-false' && ['true', 'false'].map((value) => (
              <button key={value} type="button" onClick={() => changeAnswer(value)} className={`mr-2 rounded-lg border px-4 py-2 ${answers[item.id] === value ? 'border-[#9382ff] bg-[#5046e4]' : 'border-[#9382ff]/20'}`}>
                {value === 'true' ? 'Richtig' : 'Falsch'}
              </button>
            ))}
            {(item.type === 'fill-in' || item.type === 'matching') && (
              item.type === 'matching' && part.optionPools?.[item.poolId]
                ? <select value={answers[item.id] ?? ''} onChange={(event) => changeAnswer(event.target.value)} className="w-full rounded-lg border border-[#9382ff]/20 bg-[#10093a] p-3">
                    <option value="">Antwort wählen</option>
                    {part.optionPools[item.poolId].map((option) => <option key={option.id} value={option.id}>{option.text}</option>)}
                  </select>
                : <input value={answers[item.id] ?? ''} onChange={(event) => changeAnswer(event.target.value)} placeholder={item.type === 'fill-in' ? item.placeholder : 'Nhập đáp án'} className="w-full rounded-lg border border-[#9382ff]/20 bg-[#10093a] p-3" />
            )}
            {(item.type === 'writing' || item.type === 'speaking') && (
              <textarea
                value={responses[item.id]?.text ?? ''}
                onChange={(event) => setResponses((previous) => ({
                  ...previous,
                  [item.id]: { kind: 'text', text: event.target.value, wordCount: event.target.value.trim().split(/\s+/).filter(Boolean).length },
                }))}
                rows={6}
                placeholder={item.type === 'writing' ? 'Viết câu trả lời của bạn…' : 'Ghi chú nội dung phần nói…'}
                className="w-full rounded-lg border border-[#9382ff]/20 bg-[#10093a] p-3"
              />
            )}
          </div>
          {checked[item.id] && (
            <div className={`mt-4 rounded-lg p-3 text-sm ${checked[item.id].correct ? 'bg-emerald-950/40 text-emerald-300' : 'bg-rose-950/40 text-rose-300'}`}>
              <p>{checked[item.id].correct ? 'Đúng!' : `Chưa đúng. Đáp án: ${checked[item.id].correctAnswer ?? ''}`}</p>
              {checked[item.id]?.explanation?.vi && <p className="mt-1 text-xs">{checked[item.id]?.explanation?.vi}</p>}
            </div>
          )}
          {mode === 'practice' && item.type !== 'writing' && item.type !== 'speaking' && (
            <button type="button" onClick={() => void checkAnswer()} className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#9382ff]/40 px-4 py-2 text-sm">
              <Check className="h-4 w-4" /> Kiểm tra
            </button>
          )}
          <div className="mt-7 flex items-center justify-between border-t border-[#9382ff]/15 pt-4">
            <button
              type="button"
              disabled={index === 0 || sequential}
              onClick={() => setIndex((value) => Math.max(0, value - 1))}
              className="inline-flex items-center gap-2 rounded-lg border border-[#9382ff]/20 px-3 py-2 text-sm disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" /> Trước
            </button>
            {index < flatItems.length - 1 ? (
              <button type="button" onClick={() => setIndex((value) => value + 1)} className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-iris)] px-4 py-2 text-sm font-bold text-[var(--color-lilac-white)] transition-opacity hover:opacity-90">
                Tiếp <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <span className="text-xs text-[var(--color-ash)]">
                {submitted ? 'Đã nộp bài' : 'Hết câu hỏi'}
              </span>
            )}
          </div>
          {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
          {submitted && <p className="mt-3 text-sm text-emerald-300">Đã nộp bài.</p>}
        </section>
      </main>



      {showExitConfirm && !preview && !submitted && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-void)]/70 p-4 backdrop-blur-sm"
          role="presentation"
          onClick={() => {
            if (!isExiting) setShowExitConfirm(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="exit-exam-title"
            className="reflect-panel w-full max-w-md rounded-2xl p-6 text-[var(--color-lilac-white)] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="exit-exam-title" className="text-2xl font-bold leading-tight text-[var(--color-lilac-white)]">
              Rời bài thi?
            </h2>
            <p className="mt-3 text-[15px] leading-7 text-[var(--color-ash)]">
              Bạn muốn lưu tiến trình để làm tiếp sau, hay bỏ tiến trình hiện tại trước khi rời?
            </p>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={isExiting}
                onClick={() => void handleExitDiscard()}
                className="rounded-xl border border-[color:var(--color-lavender)]/30 bg-transparent px-4 py-2.5 text-sm font-semibold text-[var(--color-ash)] transition-colors hover:bg-[var(--color-indigo-elevated)]/60 hover:text-[var(--color-lilac-white)] disabled:opacity-50"
              >
                Bỏ tiến trình
              </button>
              <button
                type="button"
                disabled={isExiting}
                onClick={() => setShowExitConfirm(false)}
                className="rounded-xl border border-[color:var(--color-lavender)]/30 bg-[var(--color-indigo-elevated)] px-4 py-2.5 text-sm font-semibold text-[var(--color-lilac-white)] transition-colors hover:bg-[var(--color-indigo-elevated)]/80 disabled:opacity-50"
              >
                Ở lại
              </button>
              <button
                type="button"
                disabled={isExiting}
                onClick={() => void handleExitSave()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-iris)] px-4 py-2.5 text-sm font-semibold text-[var(--color-lilac-white)] shadow-[0_0_16px_color-mix(in_srgb,var(--color-iris)_35%,transparent)] transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {isExiting && <Loader2 className="h-4 w-4 animate-spin" />}
                Lưu và rời
              </button>
            </div>
          </div>
        </div>
      )}

      {showSubmitConfirm && !preview && !submitted && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-void)]/70 p-4 backdrop-blur-sm"
          role="presentation"
          onClick={() => {
            if (!isSubmitting) setShowSubmitConfirm(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="submit-exam-title"
            className="reflect-panel w-full max-w-md rounded-2xl p-6 text-[var(--color-lilac-white)] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="submit-exam-title" className="text-2xl font-bold leading-tight text-[var(--color-lilac-white)]">
              Nộp bài thi?
            </h2>

            <div className="mt-3 text-[15px] leading-7 text-[var(--color-ash)]">
              {unansweredCount === 0 ? (
                <p>Bạn đã trả lời tất cả câu hỏi. Bạn có chắc muốn nộp bài không?</p>
              ) : unansweredCount === 1 ? (
                <p>
                  <span className="font-semibold text-[var(--color-lilac-white)]">1</span> câu hỏi chưa trả lời.
                </p>
              ) : (
                <>
                  <p>
                    <span className="font-semibold text-[var(--color-lilac-white)]">{unansweredCount}</span> câu hỏi chưa trả lời.
                  </p>
                  <p className="mt-2 text-sm text-[var(--color-lavender)]">Các câu chưa trả lời sẽ bị tính sai.</p>
                </>
              )}
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowSubmitConfirm(false)}
                className="rounded-xl border border-[color:var(--color-lavender)]/30 bg-[var(--color-indigo-elevated)] px-4 py-2.5 text-sm font-semibold text-[var(--color-lilac-white)] transition-colors hover:bg-[var(--color-indigo-elevated)]/80 disabled:opacity-50"
              >
                Tiếp tục làm bài
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void finish()}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-iris)] px-4 py-2.5 text-sm font-semibold text-[var(--color-lilac-white)] transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Nộp bài
              </button>
            </div>
          </div>
        </div>
      )}
      <WordLookupModal
        data={lookupData}
        isOpen={lookupOpen}
        onClose={() => setLookupOpen(false)}
        onSaveToVocab={(itemToSave) => void saveLookup(itemToSave)}
        isAlreadySaved={isLookupSaved}
        anchorRect={lookupAnchor}
        canSave={!timed}
        onApplyHighlight={applyHighlight}
      />
    </div>
  );
};
