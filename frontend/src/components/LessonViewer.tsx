import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Clock, Volume2 } from 'lucide-react';
import type { LessonBlock, LessonDoc, TipDoc, UserContentStateView, VocabEntry } from '@tiengduc/api-contracts';
import type { VocabItem } from '../types';
import { WordLookupModal } from './WordLookupModal';
import type { WordLookupData } from './WordLookupModal';
import {
  checkLessonAnswer,
  checkTipAnswer,
  getApiToken,
  getLessonTranscripts,
  getTipTranscripts,
  saveCustomVocabulary,
  saveLessonProgress,
  saveTipProgress,
  saveVocabulary,
  searchVocabulary,
} from '../lib/api';

interface LessonViewerProps {
  lesson: (LessonDoc | TipDoc) & { user: UserContentStateView | null };
  blocks: LessonBlock[];
  glossary: Record<string, VocabEntry>;
  onClose: () => void;
  onSaveVocab: (item: Omit<VocabItem, 'id'>) => void;
  onShowToast: (message: string) => void;
  /** Renders the lesson without persisting progress or vocabulary. */
  preview?: boolean;
  /** Transcripts supplied by the caller (used by preview). */
  transcripts?: Record<string, { body: string }>;
  /** Overrides server-side answer checking (used by preview). */
  onCheckAnswer?: (itemId: string, answer: string) => Promise<{ correct: boolean; explanation?: { vi: string } }>;
  contentKind?: 'lesson' | 'tip';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function itemForVocab(entry: VocabEntry): Omit<VocabItem, 'id'> {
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

export const LessonViewer: React.FC<LessonViewerProps> = ({
  lesson,
  blocks,
  glossary,
  onClose,
  onSaveVocab,
  onShowToast,
  preview = false,
  transcripts: providedTranscripts,
  onCheckAnswer,
  contentKind = 'lesson',
}) => {
  const localProgress = (() => {
    try {
      const key = contentKind === 'tip'
        ? `tiengduc.tipProgress.${lesson.id}`
        : `tiengduc.lessonProgress.${lesson.id}`;
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as { lastBlockIndex?: number; doneBlockIds?: string[] }) : null;
    } catch {
      return null;
    }
  })();
  const isRedo = lesson.user?.status === 'completed';
  const [index, setIndex] = useState(
    isRedo ? 0 : Math.min(lesson.user?.lastBlockIndex ?? localProgress?.lastBlockIndex ?? 0, Math.max(0, blocks.length - 1))
  );
  const [doneBlockIds, setDoneBlockIds] = useState<string[]>(isRedo ? [] : (lesson.user?.doneBlockIds ?? localProgress?.doneBlockIds ?? []));
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Record<string, { correct: boolean; correctAnswer?: string; explanation?: { vi: string } }>>({});
  const [error, setError] = useState('');
  const [transcripts, setTranscripts] = useState<Record<string, { body: string }>>({});
  const [showTranscripts, setShowTranscripts] = useState(false);
  const [audioRate, setAudioRate] = useState(1);
  const [summary, setSummary] = useState<{ total: number; answered: number; correct: number; allAnswered: boolean; isComplete: boolean } | null>(null);
  const [lookupEntry, setLookupEntry] = useState<VocabEntry | null>(null);
  const [lookupFallback, setLookupFallback] = useState<{ lemma: string; meaningVi: string } | null>(null);
  const [lookupData, setLookupData] = useState<WordLookupData | null>(null);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [isLookupSaved, setIsLookupSaved] = useState(false);
  const [lookupAnchor, setLookupAnchor] = useState<{ top: number; left: number; width: number; height: number; bottom: number; right: number } | null>(null);
  const isTip = contentKind === 'tip';
  // Reading-only lessons have no exercises, so finishing them works like a tip: mark as seen.
  const hasQuestions = blocks.some((block) => block.type === 'exercise' && block.items.length > 0);
  const isReadingOnly = !isTip && !hasQuestions;

  const block = blocks[index];
  const persistProgress = async (
    targetIndex: number,
    done: string[],
    checkedOverride?: Record<string, { correct: boolean; correctAnswer?: string; explanation?: { vi: string } }>
  ) => {
    if (preview) return true;
    try {
      const checkedMap = checkedOverride ?? checked;
      const allQuestionIds = blocks.flatMap((b) => (b.type === 'exercise' ? b.items.map((i) => i.id) : []));
      const questionTotal = allQuestionIds.length;
      const questionCorrect = allQuestionIds.filter((id) => checkedMap[id]?.correct === true).length;

      if (await getApiToken()) {
        if (contentKind === 'tip') {
          await saveTipProgress(lesson.id, { lastBlockIndex: targetIndex, doneBlockIds: done });
        } else {
          await saveLessonProgress(lesson.id, {
            lastBlockIndex: targetIndex,
            doneBlockIds: done,
            ...(questionTotal > 0 ? { questionCorrect, questionTotal } : {}),
          });
        }
      } else {
        const key = contentKind === 'tip'
          ? `tiengduc.tipProgress.${lesson.id}`
          : `tiengduc.lessonProgress.${lesson.id}`;
        localStorage.setItem(key, JSON.stringify({
          lastBlockIndex: targetIndex,
          doneBlockIds: done,
          ...(questionTotal > 0 ? { questionCorrect, questionTotal } : {}),
        }));
      }
      setError('');
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể lưu tiến trình.');
      return false;
    }
  };

  const moveTo = (nextIndex: number) => {
    if (!block) return;
    const done = doneBlockIds.includes(block.id) ? doneBlockIds : [...doneBlockIds, block.id];
    setDoneBlockIds(done);
    setIndex(nextIndex);
    void persistProgress(nextIndex, done);
  };

  const checkAnswer = async (itemId: string) => {
    try {
      const result = onCheckAnswer
        ? await onCheckAnswer(itemId, answers[itemId] ?? '')
        : contentKind === 'tip'
          ? await checkTipAnswer(lesson.id, itemId, answers[itemId] ?? '')
          : await checkLessonAnswer(lesson.id, itemId, answers[itemId] ?? '');
      setChecked((previous) => ({ ...previous, [itemId]: result }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể kiểm tra đáp án.');
    }
  };

  const fetchTranscripts = async () => {
    if (providedTranscripts) {
      setTranscripts(providedTranscripts);
      setShowTranscripts(true);
      return;
    }
    try {
      const result = contentKind === 'tip'
        ? await getTipTranscripts(lesson.id)
        : await getLessonTranscripts(lesson.id);
      setTranscripts(result.transcripts);
      setShowTranscripts(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể tải transcript.');
    }
  };

  const saveWord = async (entry: VocabEntry) => {
    if (preview) {
      onShowToast('Chế độ xem trước: không lưu từ vựng.');
      return;
    }
    try {
      if (await getApiToken()) {
        await saveVocabulary(entry.id, { kind: contentKind, contentId: lesson.id });
      } else {
        const key = 'tiengduc.guestVocabulary';
        const stored = JSON.parse(localStorage.getItem(key) ?? '[]') as { id: string; vocab: Omit<VocabItem, 'id'> }[];
        if (!stored.some((item) => item.id === entry.id)) {
          localStorage.setItem(key, JSON.stringify([{ id: entry.id, vocab: itemForVocab(entry) }, ...stored]));
        }
      }
      onSaveVocab(itemForVocab(entry));
      onShowToast(`Đã lưu "${entry.lemma}" vào sổ từ vựng.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể lưu từ vựng.');
    }
  };

  const lookupSelection = async () => {
    if (preview) return;
    const selection = window.getSelection();
    const selected = selection?.toString().trim();
    if (!selected || selected.length > 100) return;
    const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null;
    const rect = range?.getBoundingClientRect();
    setLookupAnchor(rect ? { top: rect.top, left: rect.left, width: rect.width, height: rect.height, bottom: rect.bottom, right: rect.right } : null);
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
      const data = res.ok ? await res.json() as { responseData?: { translatedText?: string } } : null;
      const meaningVi = data?.responseData?.translatedText?.trim();
      const usableMeaning = meaningVi && meaningVi.toLowerCase() !== selected.toLowerCase() && !meaningVi.toUpperCase().includes('MYMEMORY WARNING')
        ? meaningVi
        : `Chưa có nghĩa tự động cho "${selected}".`;

      setLookupEntry(null);
      setLookupFallback({ lemma: selected, meaningVi: usableMeaning });
      setLookupData({ word: selected, level: 'B1' as WordLookupData['level'], meaningVi: usableMeaning });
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
          await saveVocabulary(lookupEntry.id, { kind: contentKind, contentId: lesson.id });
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
            source: { kind: contentKind, contentId: lesson.id, sentence: lookupFallback.lemma },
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

  const buildDoneIds = (isComplete: boolean) => {
    if (isComplete) return blocks.map((b) => b.id);
    const base = block && !doneBlockIds.includes(block.id) ? [...doneBlockIds, block.id] : [...doneBlockIds];
    // Prevent accidental completion: backend marks "completed" when all blocks are done.
    if (blocks.length > 0 && blocks.every((b) => base.includes(b.id))) {
      const keepUndone = blocks[blocks.length - 1]?.id;
      return base.filter((id) => id !== keepUndone);
    }
    return base;
  };

  const handleFinish = async () => {
    if (!block) return;
    const allQuestionIds = blocks.flatMap((b) => (b.type === 'exercise' ? b.items.map((i) => i.id) : []));

    // Auto-check answered questions that haven't been checked yet so completion is accurate.
    const nextChecked = { ...checked };
    for (const id of allQuestionIds) {
      const ans = (answers[id] ?? '').trim();
      if (ans && !nextChecked[id]) {
        try {
          const result = onCheckAnswer
            ? await onCheckAnswer(id, ans)
            : contentKind === 'tip'
              ? await checkTipAnswer(lesson.id, id, ans)
              : await checkLessonAnswer(lesson.id, id, ans);
          nextChecked[id] = result;
        } catch {
          // leave unchecked; it won't count as correct
        }
      }
    }
    if (Object.keys(nextChecked).length !== Object.keys(checked).length) setChecked(nextChecked);

    const answeredCount = allQuestionIds.filter((id) => (answers[id] ?? '').trim().length > 0).length;
    const correctCount = allQuestionIds.filter((id) => nextChecked[id]?.correct === true).length;
    const allAnswered = allQuestionIds.length > 0 && answeredCount === allQuestionIds.length;
    const allCorrect = allQuestionIds.length > 0 && allQuestionIds.every((id) => nextChecked[id]?.correct === true);
    const isComplete = isTip || allQuestionIds.length === 0 || (allAnswered && allCorrect);

    if (isTip || isReadingOnly) {
      const done = buildDoneIds(true);
      setDoneBlockIds(done);
      const ok = await persistProgress(index, done, nextChecked);
      if (!ok && !preview) return;
      onShowToast(isTip ? 'Đã đánh dấu đã xem.' : 'Đã đánh dấu đã xem bài học.');
      onClose();
      return;
    }

    // Lesson: show summary, let user choose save or not.
    setSummary({
      total: allQuestionIds.length,
      answered: answeredCount,
      correct: correctCount,
      allAnswered,
      isComplete,
    });
  };

  const handleSaveAndClose = async () => {
    if (!summary) return;
    const done = buildDoneIds(summary.isComplete);
    setDoneBlockIds(done);
    const ok = await persistProgress(index, done);
    if (!ok && !preview) return;
    onShowToast(summary.isComplete ? 'Đã nộp bài.' : 'Đã lưu tiến độ. Bạn có thể quay lại làm tiếp.');
    onClose();
  };

  const handleCloseWithoutSaving = () => {
    onClose();
  };

  const renderBlock = (current: LessonBlock) => {
    if (current.type === 'text') {
      return (
        <article className="space-y-4 whitespace-pre-wrap text-base leading-8">
          {current.body.de && <p lang="de">{current.body.de}</p>}
          {current.body.vi && <p className="text-sm text-[#a8a6b7]">{current.body.vi}</p>}
          {current.body.en && <p className="text-sm text-[#a8a6b7]">{current.body.en}</p>}
        </article>
      );
    }
    if (current.type === 'tip') {
      return <aside className="rounded-xl border border-amber-400/30 bg-amber-950/20 p-4 text-amber-100">{current.body.vi}</aside>;
    }
    if (current.type === 'vocab') {
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          {current.entryIds.map((id) => {
            const entry = glossary[id];
            if (!entry) return null;
            return (
              <article key={id} className="rounded-xl border border-[#9382ff]/20 bg-[#10093a]/50 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold">{entry.article ? `${entry.article} ` : ''}{entry.lemma}</h3>
                    <p className="mt-1 text-sm text-[#c8bfff]">{entry.meaning.vi}</p>
                  </div>
                  <button type="button" onClick={() => void saveWord(entry)} aria-label={`Lưu từ ${entry.lemma}`} className="text-[#9382ff]">
                    <Check className="h-4 w-4" />
                  </button>
                </div>
                {entry.examples[0] && <p className="mt-3 text-xs text-[#a8a6b7]">{entry.examples[0].de}<br />{entry.examples[0].vi}</p>}
              </article>
            );
          })}
        </div>
      );
    }
    if (current.type === 'media') {
      if (current.stimulus.type === 'audio') {
        return (
          <div className="space-y-3">
            <audio src={current.stimulus.url} controls onRateChange={(event) => setAudioRate(event.currentTarget.playbackRate)} onLoadedMetadata={(event) => { event.currentTarget.playbackRate = audioRate; }} className="w-full" />
            <button type="button" onClick={() => setAudioRate((rate) => rate === 0.75 ? 1 : 0.75)} className="inline-flex items-center gap-2 rounded-lg border border-[#9382ff]/25 px-3 py-2 text-xs">
              <Volume2 className="h-4 w-4" /> Tốc độ {audioRate === 0.75 ? '0,75×' : '1×'}
            </button>
            <button type="button" onClick={() => void fetchTranscripts()} className="ml-2 text-xs text-[#c8bfff]">
              {showTranscripts ? 'Transcript đã tải' : 'Hiện transcript'}
            </button>
            {showTranscripts && Object.values(transcripts).map((transcript, transcriptIndex) => (
              <p key={transcriptIndex} className="whitespace-pre-wrap text-sm leading-7 text-[#a8a6b7]">{transcript.body}</p>
            ))}
          </div>
        );
      }
      if (current.stimulus.type === 'text') {
        return <p className="whitespace-pre-wrap leading-7">{current.stimulus.body}</p>;
      }
      return <img src={current.stimulus.url} alt={current.stimulus.alt} className="max-h-[28rem] rounded-xl object-contain" />;
    }
    return (
      <div className="space-y-5">
        {current.stimuli?.map((stimulus) => stimulus.type === 'text'
          ? <p key={stimulus.id} className="whitespace-pre-wrap leading-7">{stimulus.body}</p>
          : null)}
        {current.items.map((item) => (
          <div key={item.id} className="rounded-xl border border-[#9382ff]/15 p-4">
            <p className="font-semibold">{item.number}. {item.prompt}</p>
            {item.type === 'multiple-choice' && item.options.map((option) => (
              <label key={option.id} className="mt-2 flex items-center gap-2 text-sm">
                <input type="radio" name={item.id} checked={answers[item.id] === option.id} onChange={() => setAnswers((previous) => ({ ...previous, [item.id]: option.id }))} />
                {option.label}. {option.text}
              </label>
            ))}
            {item.type === 'true-false' && ['true', 'false'].map((value) => (
              <label key={value} className="mr-4 mt-2 inline-flex items-center gap-1 text-sm">
                <input type="radio" name={item.id} checked={answers[item.id] === value} onChange={() => setAnswers((previous) => ({ ...previous, [item.id]: value }))} />
                {value === 'true' ? 'Richtig' : 'Falsch'}
              </label>
            ))}
            {(item.type === 'fill-in' || item.type === 'matching') && (
              <input value={answers[item.id] ?? ''} placeholder={item.type === 'fill-in' ? item.placeholder : 'Antwort'} onChange={(event) => setAnswers((previous) => ({ ...previous, [item.id]: event.target.value }))} className="mt-3 w-full rounded-lg border border-[#9382ff]/20 bg-[#10093a] p-2" />
            )}
            {item.type === 'writing' && (
              <textarea value={answers[item.id] ?? ''} onChange={(event) => setAnswers((previous) => ({ ...previous, [item.id]: event.target.value }))} className="mt-3 w-full rounded-lg border border-[#9382ff]/20 bg-[#10093a] p-2" rows={4} />
            )}
            {item.type !== 'speaking' && (
              <button type="button" onClick={() => void checkAnswer(item.id)} className="mt-3 rounded-lg bg-[#5046e4] px-3 py-1.5 text-xs font-bold">Kiểm tra</button>
            )}
            {checked[item.id] && (() => {
              const result = checked[item.id]!;
              const answerText = result.correctAnswer
                ? (() => {
                    const ans = result.correctAnswer;
                    const opt = 'options' in item ? item.options?.find((o) => o.id === ans) : undefined;
                    return opt ? `${opt.label ?? opt.id.toUpperCase()}. ${opt.text}` : ans;
                  })()
                : null;
              return (
                <div className={`mt-2 text-sm ${result.correct ? 'text-emerald-300' : 'text-rose-300'}`}>
                  <p>{result.correct ? 'Đúng!' : 'Chưa đúng.'}{result.explanation?.vi ? ` ${result.explanation.vi}` : ''}</p>
                  {!result.correct && answerText && (
                    <p className="mt-1 text-[#c8bfff]">Đáp án đúng: <span className="font-semibold">{answerText}</span></p>
                  )}
                </div>
              );
            })()}
          </div>
        ))}
      </div>
    );
  };

  if (!block) {
    return (
      <div className="min-h-screen bg-[#030014] p-8 text-white">
        {isTip ? 'Mẹo chưa có nội dung.' : 'Bài học chưa có nội dung.'}
      </div>
    );
  }

  if (summary) {
    const unanswered = Math.max(0, summary.total - summary.answered);
    return (
      <div className="min-h-screen bg-[#030014] text-[#f4f0ff]">
        <header className="flex items-center justify-between border-b border-[#9382ff]/20 bg-[#060317] px-4 py-4">
          <button type="button" onClick={onClose} className="inline-flex items-center gap-2 text-sm text-[#c8bfff]"><ArrowLeft className="h-4 w-4" /> Danh sách</button>
          <div className="text-center">
            <h1 className="font-bold">{lesson.title}</h1>
            <p className="text-xs text-[#a8a6b7]">Tóm tắt bài học</p>
          </div>
          <span className="text-xs text-[#9382ff]">{lesson.level.toUpperCase()}</span>
        </header>
        <main className="mx-auto max-w-3xl p-4 sm:p-8">
          <section className="rounded-2xl border border-[#9382ff]/20 bg-[#060317] p-6 sm:p-8">
            <h2 className="font-display text-2xl font-black text-[#f4f0ff]">Kết quả</h2>
            <p className="mt-2 text-sm text-[#a8a6b7]">
              {summary.total === 0
                ? 'Bài học này không có câu hỏi.'
                : summary.isComplete
                  ? 'Bạn đã trả lời đúng tất cả câu hỏi. Bài học sẽ được đánh dấu đã hoàn thành.'
                  : summary.allAnswered
                    ? 'Bạn đã trả lời hết câu hỏi nhưng chưa đúng hết. Bài học sẽ được đánh dấu đang làm.'
                    : 'Bạn chưa trả lời hết câu hỏi. Bài học sẽ được đánh dấu đang làm.'}
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#9382ff]/15 bg-[#10093a]/50 p-4">
                <p className="text-[11px] uppercase tracking-wide text-[#918ea0]">Đã trả lời</p>
                <p className="mt-1 text-2xl font-black text-[#f4f0ff]">{summary.answered}<span className="text-sm font-semibold text-[#a8a6b7]">/{summary.total}</span></p>
              </div>
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/20 p-4">
                <p className="text-[11px] uppercase tracking-wide text-emerald-300/80">Đúng</p>
                <p className="mt-1 text-2xl font-black text-emerald-300">{summary.correct}</p>
              </div>
              <div className="rounded-xl border border-amber-500/20 bg-amber-950/20 p-4">
                <p className="text-[11px] uppercase tracking-wide text-amber-200/80">Chưa trả lời</p>
                <p className="mt-1 text-2xl font-black text-amber-200">{unanswered}</p>
              </div>
            </div>

            {error && <p role="alert" className="mt-4 text-sm text-rose-300">{error}</p>}

            <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-[#9382ff]/15 pt-5">
              <button
                type="button"
                onClick={() => void handleSaveAndClose()}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold text-white"
              >
                <Check className="h-4 w-4" /> Lưu và quay lại
              </button>
              <button
                type="button"
                onClick={handleCloseWithoutSaving}
                className="inline-flex items-center gap-2 rounded-lg border border-[#9382ff]/25 px-4 py-2 text-sm font-bold text-[#c8bfff]"
              >
                Không lưu, quay lại
              </button>
              <button
                type="button"
                onClick={() => setSummary(null)}
                className="ml-auto text-sm text-[#918ea0] underline-offset-2 hover:text-[#f4f0ff] hover:underline"
              >
                Quay lại bài làm
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#030014] text-[#f4f0ff]">
      <header className="flex items-center justify-between border-b border-[#9382ff]/20 bg-[#060317] px-4 py-4">
        <button type="button" onClick={onClose} className="inline-flex items-center gap-2 text-sm text-[#c8bfff]"><ArrowLeft className="h-4 w-4" /> Danh sách</button>
        <div className="text-center">
          <h1 className="font-bold">{lesson.title}</h1>
          <p className="text-xs text-[#a8a6b7]"><Clock className="mr-1 inline h-3 w-3" />{lesson.estimatedMinutes} phút · {index + 1}/{blocks.length}</p>
        </div>
        <span className="text-xs text-[#9382ff]">{lesson.level.toUpperCase()}</span>
      </header>
      <main className="mx-auto max-w-4xl p-4 sm:p-8">
        <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-[#10093a]">
          <div className="h-full bg-[#9382ff] transition-all" style={{ width: `${blocks.length ? Math.round((doneBlockIds.length / blocks.length) * 100) : 0}%` }} />
        </div>
        <section onMouseUp={() => void lookupSelection()} className="rounded-2xl border border-[#9382ff]/20 bg-[#060317] p-5 sm:p-8">
          <p className="mb-5 text-xs font-bold uppercase tracking-wider text-[#9382ff]">
            {block.type === 'exercise' ? 'Luyện tập' : block.type === 'vocab' ? 'Từ vựng' : block.type === 'tip' ? 'Mẹo học' : isTip ? 'Mẹo' : 'Bài học'}
          </p>
          {renderBlock(block)}
          {error && <p role="alert" className="mt-4 text-sm text-rose-300">{error}</p>}
          <div className="mt-8 flex justify-between border-t border-[#9382ff]/15 pt-4">
            <button type="button" disabled={index === 0} onClick={() => setIndex((value) => Math.max(0, value - 1))} className="inline-flex items-center gap-2 rounded-lg border border-[#9382ff]/20 px-3 py-2 text-sm disabled:opacity-40">
              <ArrowLeft className="h-4 w-4" /> Trước
            </button>
            {index < blocks.length - 1 ? (
              <button type="button" onClick={() => moveTo(index + 1)} className="inline-flex items-center gap-2 rounded-lg bg-[#5046e4] px-4 py-2 text-sm font-bold">
                Tiếp <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button type="button" onClick={() => void handleFinish()} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold">
                <Check className="h-4 w-4" /> {isTip || isReadingOnly ? 'Đã xem' : 'Nộp bài'}
              </button>
            )}
          </div>
        </section>
      </main>
      <WordLookupModal
        data={lookupData}
        isOpen={lookupOpen}
        onClose={() => setLookupOpen(false)}
        onSaveToVocab={(itemToSave) => void saveLookup(itemToSave)}
        isAlreadySaved={isLookupSaved}
        anchorRect={lookupAnchor}
      />
    </div>
  );
};
