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
  saveVocabulary,
  searchVocabulary,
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
}) => {
  const flatItems = useMemo<FlatItem[]>(
    () => content.parts.flatMap((part, partIndex) => part.items.map((item) => ({ item, partIndex }))),
    [content]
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
  const [error, setError] = useState('');
  const [transcripts, setTranscripts] = useState<Record<string, { body: string }>>({});
  const [showTranscripts, setShowTranscripts] = useState(false);
  const [lookupEntry, setLookupEntry] = useState<VocabEntry | null>(null);
  const [lookupData, setLookupData] = useState<WordLookupData | null>(null);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [isLookupSaved, setIsLookupSaved] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const submittedRef = useRef(false);
  const startedAtRef = useRef(
    typeof draft?.startedAt === 'string' ? Date.parse(draft.startedAt) : Date.now()
  );

  const active = flatItems[index];
  const part = active ? content.parts[active.partIndex] : undefined;
  const item = active?.item;
  const stimulus = item?.stimulusId
    ? part?.stimuli.find((candidate) => candidate.id === item.stimulusId)
    : part?.stimuli.find((candidate) => candidate.type === 'text') ?? part?.stimuli[0];
  const timed = mode === 'timed';
  const sequential = exam.navigation === 'sequential';

  const finish = async () => {
    if (preview) return;
    if (submittedRef.current || isSubmitting) return;
    submittedRef.current = true;
    setIsSubmitting(true);
    setError('');
    try {
      const timeSpentSeconds = timed
        ? Math.max(0, exam.durationMinutes * 60 - secondsRemaining)
        : Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000));
      const response = await submitExam(exam.id, {
        mode,
        answers,
        responses,
        timeSpentSeconds,
      });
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
    if (preview) return;
    let activeEffect = true;
    const timer = window.setTimeout(async () => {
      try {
        if (!await getApiToken()) return;
        const activePartIndex = active?.partIndex ?? 0;
        await saveExamDraft(exam.id, {
          mode,
          answers,
          responses,
          activePartIndex,
          currentItemIndex: index,
          secondsRemaining: timed ? secondsRemaining : null,
          audioPlays,
          highlights: [],
          startedAt: new Date(startedAtRef.current).toISOString(),
        });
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
  }, [exam.id, mode, answers, responses, index, secondsRemaining, audioPlays, active?.partIndex, timed, preview]);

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
    if (timed || preview) return;
    const selected = window.getSelection()?.toString().trim();
    if (!selected || selected.length > 100) return;
    const normalized = selected.toLocaleLowerCase();
    const fromGlossary = Object.values(glossary).find((entry) =>
      [entry.lemma, ...entry.forms].some((form) => form.toLocaleLowerCase() === normalized)
    );
    try {
      const found = fromGlossary
        ? { entry: fromGlossary, saved: false }
        : (await searchVocabulary(selected, 1)).results[0];
      if (!found) return;
      setLookupEntry(found.entry);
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
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể tra từ.');
    }
  };

  const saveLookup = async (itemToSave: Omit<VocabItem, 'id'>) => {
    if (preview) return;
    if (!lookupEntry) return;
    try {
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
      onSaveVocab?.(itemToSave);
      setIsLookupSaved(true);
      onShowToast('Đã lưu từ vào sổ từ vựng.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể lưu từ vựng.');
    }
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
    <div className="min-h-screen bg-[#030014] text-[#f4f0ff]">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#9382ff]/20 bg-[#060317] px-4 py-3">
        <button type="button" onClick={onExit} className="inline-flex items-center gap-2 text-sm text-[#c8bfff]">
          <ArrowLeft className="h-4 w-4" /> Rời bài
        </button>
        <div className="min-w-0 text-center">
          <h1 className="truncate text-sm font-bold">{exam.title}</h1>
          <p className="text-xs text-[#a8a6b7]">Câu {index + 1}/{flatItems.length}</p>
        </div>
        {timed ? (
          <span className="inline-flex items-center gap-2 font-mono text-sm">
            <Clock className="h-4 w-4 text-[#9382ff]" /> {formatTime(secondsRemaining)}
          </span>
        ) : <span className="text-xs text-[#9382ff]">Luyện tập</span>}
      </header>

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
            <article className="whitespace-pre-wrap text-base leading-8 text-[#f4f0ff]">
              {stimulus.body}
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

        <section className="rounded-2xl border border-[#9382ff]/20 bg-[#060317] p-5">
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
              <button type="button" onClick={() => setIndex((value) => value + 1)} className="inline-flex items-center gap-2 rounded-lg bg-[#5046e4] px-4 py-2 text-sm font-bold">
                Tiếp <ArrowRight className="h-4 w-4" />
              </button>
            ) : preview ? (
              <button type="button" onClick={onExit} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold">
                <Check className="h-4 w-4" /> Kết thúc xem trước
              </button>
            ) : (
              <button type="button" disabled={isSubmitting} onClick={() => void finish()} className="inline-flex items-center gap-2 rounded-lg bg-[#5046e4] px-4 py-2 text-sm font-bold disabled:opacity-50">
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Nộp bài
              </button>
            )}
          </div>
          {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
          {submitted && <p className="mt-3 text-sm text-emerald-300">Đã nộp bài.</p>}
        </section>
      </main>
      <WordLookupModal
        data={lookupData}
        isOpen={lookupOpen}
        onClose={() => setLookupOpen(false)}
        onSaveToVocab={(itemToSave) => void saveLookup(itemToSave)}
        isAlreadySaved={isLookupSaved}
      />
    </div>
  );
};
