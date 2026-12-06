import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Clock, Volume2 } from 'lucide-react';
import type { LessonBlock, LessonDoc, TipDoc, UserContentStateView, VocabEntry } from '@tiengduc/api-contracts';
import type { VocabItem } from '../types';
import {
  checkLessonAnswer,
  checkTipAnswer,
  getApiToken,
  getLessonTranscripts,
  getTipTranscripts,
  saveLessonProgress,
  saveTipProgress,
  saveVocabulary,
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
  const [index, setIndex] = useState(
    Math.min(lesson.user?.lastBlockIndex ?? 0, Math.max(0, blocks.length - 1))
  );
  const [doneBlockIds, setDoneBlockIds] = useState<string[]>(lesson.user?.doneBlockIds ?? []);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Record<string, { correct: boolean; explanation?: { vi: string } }>>({});
  const [error, setError] = useState('');
  const [transcripts, setTranscripts] = useState<Record<string, { body: string }>>({});
  const [showTranscripts, setShowTranscripts] = useState(false);
  const [audioRate, setAudioRate] = useState(1);
  const isTip = contentKind === 'tip';

  const block = blocks[index];
  const persistProgress = async (targetIndex: number, done: string[]) => {
    if (preview) return;
    try {
      if (await getApiToken()) {
        if (contentKind === 'tip') {
          await saveTipProgress(lesson.id, { lastBlockIndex: targetIndex, doneBlockIds: done });
        } else {
          await saveLessonProgress(lesson.id, { lastBlockIndex: targetIndex, doneBlockIds: done });
        }
      } else {
        const key = contentKind === 'tip'
          ? `tiengduc.tipProgress.${lesson.id}`
          : `tiengduc.lessonProgress.${lesson.id}`;
        localStorage.setItem(key, JSON.stringify({
          lastBlockIndex: targetIndex,
          doneBlockIds: done,
        }));
      }
      setError('');
      if (done.length === blocks.length && blocks.length > 0) {
        onShowToast('Hoàn thành! Tiến độ đã được lưu.');
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể lưu tiến trình.');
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
            {checked[item.id] && <p className={`mt-2 text-sm ${checked[item.id].correct ? 'text-emerald-300' : 'text-rose-300'}`}>{checked[item.id].correct ? 'Đúng!' : 'Chưa đúng.'} {checked[item.id].explanation?.vi}</p>}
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
        <section className="rounded-2xl border border-[#9382ff]/20 bg-[#060317] p-5 sm:p-8">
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
              <button type="button" onClick={() => moveTo(index)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold">
                <Check className="h-4 w-4" /> Hoàn thành
              </button>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
