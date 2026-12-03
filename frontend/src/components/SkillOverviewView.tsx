import React, { useEffect, useState, useRef } from 'react';
import {
  Headphones,
  Mic,
  Volume2,
  BookOpen,
  Play,
  Pause,
  Repeat,
  CheckCircle2,
  Bookmark,
  Clock,
  Video,
  ChevronRight,
  ChevronLeft,
  Search,
  FileText,
  RotateCcw,
  Check,
  AlertCircle,
  HelpCircle,
  ShieldCheck,
  Award,
} from 'lucide-react';
import { ExamViewModel, HearingLesson, HearingSentence } from '../types';
import { HearingModeTabs, HearingMode } from './HearingModeTabs';
import { HearingModeSelection } from './HearingModeSelection';
import type { LessonDoc, UserContentStateView } from '@tiengduc/api-contracts';
import { LessonsCatalogView } from './LessonsCatalogView';

type CatalogLesson = LessonDoc & { user: UserContentStateView | null };

interface SkillOverviewViewProps {
  hoerenExams?: ExamViewModel[];
  onStartExam?: (exam: ExamViewModel) => void;
  hearingLessons?: HearingLesson[];
  strategyLessons?: CatalogLesson[];
  onOpenLesson?: (lessonId: string) => void;
  onToggleLessonBookmark?: (lessonId: string) => void;
  catalogLoading?: boolean;
  catalogError?: string | null;
}

export const SkillOverviewView: React.FC<SkillOverviewViewProps> = ({
  hoerenExams = [],
  onStartExam,
  hearingLessons = [],
  strategyLessons = [],
  onOpenLesson,
  onToggleLessonBookmark,
  catalogLoading = false,
  catalogError = null,
}) => {
  // Navigation inside Hören
  const [hoerenSubTab, setHoerenSubTab] = useState<'lessons' | 'exams' | 'tips'>('lessons');

  // Filters for hearing lessons
  const [hearingLevelFilter, setHearingLevelFilter] = useState('all');
  const [hearingTypeFilter, setHearingTypeFilter] = useState('all');
  const [hearingTopicFilter, setHearingTopicFilter] = useState('all');
  const [hearingStatusFilter, setHearingStatusFilter] = useState('all');
  const [lessonSearchQuery, setLessonSearchQuery] = useState('');

  // Selected Lesson & Mode
  const [selectedHearingLessonIndex, setSelectedHearingLessonIndex] = useState<number | null>(null);
  const [selectedHearingMode, setSelectedHearingMode] = useState<HearingMode | null>(null);
  const [hearingModeChoice, setHearingModeChoice] = useState<HearingMode>('dictation');

  // Practice state inside a lesson
  const [currentSentenceIndex, setCurrentSentenceIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isLooping, setIsLooping] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  // Dictation mode state
  const [dictationAnswers, setDictationAnswers] = useState<Record<number, string>>({});
  const [checkedSentences, setCheckedSentences] = useState<Record<number, boolean>>({});

  // Shadowing mode state
  const [isPracticing, setIsPracticing] = useState(false);
  const [practiceSeconds, setPracticeSeconds] = useState(0);
  const [shadowingCompleted, setShadowingCompleted] = useState<Record<number, boolean>>({});
  const practiceTimerRef = useRef<number | null>(null);

  // Bilingual sequential auto-play
  const [isAutoPlayingAll, setIsAutoPlayingAll] = useState(false);

  const openHearingLesson = (lesson: HearingLesson) => {
    if (onOpenLesson) {
      onOpenLesson(lesson.id);
      return;
    }
    setSelectedHearingLessonIndex(hearingLessons.indexOf(lesson));
    setSelectedHearingMode(null);
  };

  // Cleanup speech synthesis on unmount
  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (practiceTimerRef.current) {
        window.clearInterval(practiceTimerRef.current);
      }
    };
  }, []);

  // Voice playback using Web Speech API
  const playGermanSpeech = (text: string, rate: number = playbackRate, onFinish?: () => void) => {
    if (!('speechSynthesis' in window)) {
      setAudioError('Trình duyệt không hỗ trợ phát âm thanh qua Web Speech.');
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'de-DE';
    utterance.rate = Math.max(0.5, Math.min(2.0, rate * 0.95));

    // Try finding a German voice
    const voices = window.speechSynthesis.getVoices();
    const germanVoice = voices.find(
      (v) =>
        v.lang.toLowerCase().startsWith('de') ||
        v.name.toLowerCase().includes('german') ||
        v.name.toLowerCase().includes('deutsch')
    );
    if (germanVoice) {
      utterance.voice = germanVoice;
    }

    utterance.onend = () => {
      setIsPlaying(false);
      if (onFinish) onFinish();
    };

    utterance.onerror = (e) => {
      setIsPlaying(false);
      // Only set error if not canceled
      if (e.error !== 'canceled' && e.error !== 'interrupted') {
        setAudioError('Không thể phát âm thanh. Vui lòng thử lại.');
      }
    };

    setAudioError(null);
    setIsPlaying(true);
    window.speechSynthesis.resume();
    window.speechSynthesis.speak(utterance);
  };

  const stopAudio = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
    setIsAutoPlayingAll(false);
  };

  // Exit practice dialog handlers
  const requestExitPractice = () => {
    setShowExitConfirm(true);
  };

  const confirmExitPractice = () => {
    stopAudio();
    if (practiceTimerRef.current) {
      window.clearInterval(practiceTimerRef.current);
      practiceTimerRef.current = null;
    }
    setIsPracticing(false);
    setSelectedHearingMode(null);
    setSelectedHearingLessonIndex(null);
    setCurrentSentenceIndex(0);
    setShowExitConfirm(false);
  };

  const toggleShadowingPractice = () => {
    if (isPracticing) {
      if (practiceTimerRef.current) {
        window.clearInterval(practiceTimerRef.current);
        practiceTimerRef.current = null;
      }
      setIsPracticing(false);
      setShadowingCompleted((previous) => ({ ...previous, [currentSentenceIndex]: true }));
    } else {
      stopAudio();
      setIsPracticing(true);
      setPracticeSeconds(0);
      practiceTimerRef.current = window.setInterval(() => {
        setPracticeSeconds((previous) => {
          if (previous >= 8) {
            if (practiceTimerRef.current) window.clearInterval(practiceTimerRef.current);
            practiceTimerRef.current = null;
            setIsPracticing(false);
            setShadowingCompleted((completed) => ({
              ...completed,
              [currentSentenceIndex]: true,
            }));
            return 8;
          }
          return previous + 1;
        });
      }, 1000);
    }
  };

  // Word-by-word diff calculation for Dictation
  const computeDictationDiff = (userInput: string, targetText: string) => {
    const cleanWord = (w: string) =>
      w.toLowerCase().replace(/[.,!?;:"'«»„“\-_]/g, '').trim();

    const targetWords = targetText.trim().split(/\s+/);
    const userWords = userInput.trim().split(/\s+/).filter(Boolean);

    let matchCount = 0;
    const diffs: { target: string; user?: string; isMatch: boolean }[] = [];

    targetWords.forEach((tw, idx) => {
      const uw = userWords[idx];
      const isMatch = uw ? cleanWord(tw) === cleanWord(uw) : false;
      if (isMatch) matchCount++;
      diffs.push({
        target: tw,
        user: uw,
        isMatch,
      });
    });

    const accuracy =
      targetWords.length > 0 ? Math.round((matchCount / targetWords.length) * 100) : 0;

    return { accuracy, diffs, totalWords: targetWords.length, matchCount };
  };

  // Filtered hearing lessons
    const filteredHearingLessons = hearingLessons.filter((lesson) => {
      const matchesLevel =
        hearingLevelFilter === 'all' || lesson.level.toLowerCase() === hearingLevelFilter.toLowerCase();
      const matchesType =
        hearingTypeFilter === 'all' || lesson.type === hearingTypeFilter;
      const matchesTopic =
        hearingTopicFilter === 'all' ||
        (lesson.category && lesson.category.toLowerCase().includes(hearingTopicFilter.toLowerCase())) ||
        lesson.title.toLowerCase().includes(hearingTopicFilter.toLowerCase());
      const matchesStatus =
        hearingStatusFilter === 'all' || lesson.status === hearingStatusFilter;
      const matchesSearch =
        !lessonSearchQuery.trim() ||
        lesson.title.toLowerCase().includes(lessonSearchQuery.toLowerCase()) ||
        lesson.description.toLowerCase().includes(lessonSearchQuery.toLowerCase());

      return matchesLevel && matchesType && matchesTopic && matchesStatus && matchesSearch;
    });

    const hearingVideoCount = hearingLessons.filter((l) => l.type === 'VIDEO').length;
    const hearingAudioCount = hearingLessons.filter((l) => l.type === 'AUDIO').length;

    // 1. DIALOG: CHOOSE PRACTICE MODE
    if (selectedHearingLessonIndex !== null && selectedHearingMode === null) {
      const lesson = hearingLessons[selectedHearingLessonIndex];

      return (
        <HearingModeSelection
          lesson={lesson}
          selectedMode={hearingModeChoice}
          onSelectMode={setHearingModeChoice}
          onCancel={() => setSelectedHearingLessonIndex(null)}
          onStart={() => {
            setSelectedHearingMode(hearingModeChoice);
            setCurrentSentenceIndex(0);
          }}
        />
      );
    }

    // 2. ACTIVE PRACTICE ROOM INSIDE A LESSON
    if (selectedHearingLessonIndex !== null && selectedHearingMode !== null) {
      const lesson = hearingLessons[selectedHearingLessonIndex];
      const sentences = lesson.sentences && lesson.sentences.length > 0 ? lesson.sentences : [
        {
          id: 'def-1',
          number: 1,
          timeRange: '00:00 - 00:06',
          germanText: 'Hallo, mein Name ist Lukas und ich komme aus München.',
          phonetic: '[ˈhaloː | maɪn ˈnaːmə ɪst ˈluːkas ʊnt ɪç ˈkɔmə aʊs ˈmʏnçn̩]',
          vietnameseMeaning: 'Xin chào, tên tôi là Lukas và tôi đến từ Munich.',
          vocab: [{ word: 'der Name', meaning: 'tên gọi' }]
        }
      ];

      const currentSentence: HearingSentence =
        sentences[currentSentenceIndex] || sentences[0];

      const currentAnswer = dictationAnswers[currentSentenceIndex] || '';
      const isChecked = !!checkedSentences[currentSentenceIndex];

      const dictationResult = isChecked
        ? computeDictationDiff(currentAnswer, currentSentence.germanText)
        : null;

      const toggleCurrentAudio = (slow = false) => {
        if (isPlaying) {
          stopAudio();
        } else {
          playGermanSpeech(
            currentSentence.germanText,
            slow ? 0.75 : playbackRate,
            () => {
              if (isLooping) {
                toggleCurrentAudio(slow);
              }
            }
          );
        }
      };

      const goToSentence = (index: number) => {
        stopAudio();
        if (practiceTimerRef.current) {
          window.clearInterval(practiceTimerRef.current);
          practiceTimerRef.current = null;
        }
        setIsPracticing(false);
        setCurrentSentenceIndex(index);
      };

      return (
        <div className="min-h-[960px] space-y-5 text-[#c9c4d5]" style={{ overflowAnchor: 'none' }}>
          {/* Top Header Card */}
          <div className="relative h-[148px] overflow-hidden rounded-2xl border border-[#9382ff]/20 bg-[#0d0d19] p-4 sm:p-5 shadow-xl">
            <div className="absolute inset-x-4 top-4 h-[68px] sm:inset-x-5 sm:top-5">
              <div className="flex h-full min-w-0 items-center gap-3 pr-[430px]">
                <button
                  type="button"
                  onClick={requestExitPractice}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10093a] border border-[#9382ff]/20 text-xs font-medium text-[#c8bfff] hover:text-[#f4f0ff] hover:bg-[#1f1650] transition-all cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Thoát luyện tập</span>
                </button>
                <div className="min-w-0 border-l border-[#343341] pl-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="whitespace-nowrap text-[10px] font-mono uppercase tracking-wider text-[#9382ff] font-bold">
                      {lesson.level} · {lesson.category || 'Luyện nghe'}
                    </span>
                    <span className="whitespace-nowrap rounded bg-[#5046e4]/30 px-2 py-0.5 text-[10px] font-mono text-[#c8bfff]">
                      {selectedHearingMode === 'dictation'
                        ? 'Diktat (Chép chính tả)'
                        : selectedHearingMode === 'shadowing'
                        ? 'Shadowing (Nhại giọng)'
                        : 'Zweisprachige Untertitel (Phụ đề song ngữ)'}
                    </span>
                  </div>
                  <h1 className="mt-1 truncate text-xl sm:text-2xl font-bold tracking-tight text-[#f4f0ff] font-display">
                    {lesson.title}
                  </h1>
                </div>
              </div>

              <HearingModeTabs
                selectedMode={selectedHearingMode}
                onSelectMode={setSelectedHearingMode}
              />
            </div>

            {/* Progress Bar */}
            <div className="absolute inset-x-4 bottom-4 flex items-center justify-between gap-3 border-t border-[#9382ff]/10 pt-2.5 text-[10px] font-mono text-[#928e9f] sm:inset-x-5 sm:bottom-5">
              <span>
                CÂU HIỆN TẠI:{' '}
                <strong className="text-[#f4f0ff]">
                  {currentSentenceIndex + 1} / {sentences.length}
                </strong>
              </span>
              <div className="flex items-center gap-2">
                <div className="h-1.5 w-32 sm:w-48 rounded-full bg-[#1e1b38] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#5046e4] to-[#9382ff] transition-all duration-300"
                    style={{
                      width: `${((currentSentenceIndex + 1) / sentences.length) * 100}%`,
                    }}
                  />
                </div>
                <span className="text-[#c8bfff]">
                  {Math.round(((currentSentenceIndex + 1) / sentences.length) * 100)}%
                </span>
              </div>
            </div>
          </div>

          {/* MODE: BILINGUAL SUBTITLES (SONG NGỮ) */}
          {selectedHearingMode === 'bilingual' ? (
            <div className="grid min-h-[720px] grid-cols-1 gap-5 lg:grid-cols-3">
              {/* Play All Controls Banner */}
              <div className="reflect-panel rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#5046e4]/30 border border-[#9382ff]/30 text-[#9382ff] flex items-center justify-center font-bold">
                    文A
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#f4f0ff] font-display">
                      Đối chiếu toàn văn bản song ngữ
                    </h3>
                    <p className="text-xs text-[#a8a6b7]">
                      Bấm vào từng câu để nghe giọng bản xứ kèm bản dịch và phiên âm IPA
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (isPlaying) {
                        stopAudio();
                      } else {
                        // Play full text
                        const fullText = sentences.map((s) => s.germanText).join(' ');
                        playGermanSpeech(fullText, playbackRate);
                      }
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#5046e4] hover:bg-[#5f55ed] px-4 py-2 text-xs font-bold text-white shadow-[0_0_15px_rgba(80,70,228,0.4)] transition-all cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    <span>{isPlaying ? 'Dừng đọc' : 'Phát toàn bộ bài đọc'}</span>
                  </button>
                </div>
              </div>

              {/* Sentences List */}
              <div className="space-y-5 lg:col-span-2">
                <section
                  className="reflect-panel min-h-[480px] rounded-2xl border border-[#9382ff] bg-[#10093a]/90 p-5 shadow-[0_0_20px_rgba(147,130,255,0.2)] ring-1 ring-[#9382ff]"
                >
                  {(() => {
                    const sent = currentSentence;
                    return (
                      <>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#5046e4]/30 text-[#c8bfff]">
                            Câu {String(currentSentenceIndex + 1).padStart(2, '0')}
                          </span>
                          <span className="text-[11px] font-mono text-[#918ea0]">
                            ⏱ {sent.timeRange}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            goToSentence(currentSentenceIndex);
                            playGermanSpeech(sent.germanText, playbackRate);
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#9382ff]/20 text-[#c8bfff] hover:bg-[#9382ff] hover:text-[#060317] transition-all"
                          title="Nghe câu này"
                        >
                          <Play className="w-3.5 h-3.5 ml-0.5" />
                        </button>
                      </div>

                      {/* German Line */}
                      <p className="mt-2.5 text-base sm:text-lg font-bold text-[#f4f0ff] leading-relaxed">
                        {sent.germanText}
                      </p>

                      {/* Phonetic */}
                      <p className="mt-1 text-xs font-mono text-[#9382ff]/80">
                        {sent.phonetic}
                      </p>

                      {/* Vietnamese Translation */}
                      <p className="mt-2 text-xs sm:text-sm text-[#a8a6b7] leading-relaxed border-t border-[#9382ff]/10 pt-2">
                        {sent.vietnameseMeaning}
                      </p>

                      {/* Vocabulary chips if available */}
                      {sent.vocab && sent.vocab.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5 pt-2 border-t border-[#9382ff]/10">
                          {sent.vocab.map((v, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded-md bg-[#10093a] border border-[#9382ff]/20 text-[10px] font-mono text-[#c8bfff]"
                            >
                              <strong>{v.word}:</strong> {v.meaning}
                            </span>
                          ))}
                        </div>
                      )}
                      </>
                    );
                  })()}
                </section>
                <div className="flex justify-between">
                  <button type="button" onClick={() => goToSentence(Math.max(0, currentSentenceIndex - 1))} className="rounded-lg bg-[#343341] px-4 py-2 text-xs text-[#e3e0f3]">‹ Đoạn trước</button>
                  <button type="button" onClick={() => goToSentence(Math.min(sentences.length - 1, currentSentenceIndex + 1))} className="rounded-lg bg-[#9382ff] px-4 py-2 text-xs font-bold text-[#0d0d19]">Tiếp tục sang câu {String(Math.min(sentences.length, currentSentenceIndex + 2)).padStart(2, '0')} <ChevronRight className="ml-1 inline h-3.5 w-3.5" /></button>
                </div>
              </div>
              <aside className="h-fit rounded-2xl border border-[#9382ff]/20 bg-[#0d0d19] p-4 shadow-xl">
                <div className="flex items-center justify-between"><h2 className="font-semibold text-[#e3e0f3]">Danh sách câu</h2><span className="rounded-md bg-[#343341] px-2 py-1 text-[10px] font-mono">{sentences.length} câu</span></div>
                <div className="mt-3 space-y-2">{sentences.map((sent, idx) => <button key={sent.id} type="button" onClick={() => goToSentence(idx)} className={`w-full rounded-lg border p-3 text-left ${idx === currentSentenceIndex ? 'border-[#9382ff] bg-[#3423cb]/25' : 'border-[#343341] bg-[#12121f]'}`}><div className="flex items-center gap-2 text-xs font-semibold text-[#e3e0f3]"><span className={idx < currentSentenceIndex ? 'text-emerald-400' : idx === currentSentenceIndex ? 'text-[#c8bfff]' : 'text-[#928e9f]'}>{idx < currentSentenceIndex ? '✓' : idx === currentSentenceIndex ? '◉' : '🔒'}</span>Câu {String(idx + 1).padStart(2, '0')}<span className="ml-auto text-[9px] text-[#928e9f]">{idx < currentSentenceIndex ? 'ĐÃ NGHE' : idx === currentSentenceIndex ? 'ĐANG PHÁT' : 'Khóa'}</span></div></button>)}</div>
              </aside>
            </div>
          ) : (
            /* MODES: DICTATION & SHADOWING */
            <div className="grid min-h-[720px] grid-cols-1 gap-5 lg:grid-cols-3">
              {/* Main Interaction Column (2 cols) */}
              <div className="space-y-5 lg:col-span-2">
                {/* Audio Player Card */}
                <section className="rounded-2xl border border-[#9382ff]/20 bg-[#0d0d19] p-5 shadow-lg">
                  <div className="flex items-center justify-between text-sm font-semibold text-[#e3e0f3]">
                    <span className="flex items-center gap-2">
                      <Volume2 className="h-4 w-4 text-[#9382ff]" />
                      <span>
                        Đoạn {String(currentSentenceIndex + 1).padStart(2, '0')}{' '}
                        <small className="font-mono text-[#928e9f]">
                          ({currentSentence.timeRange})
                        </small>
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsLooping(!isLooping)}
                      className={`text-xs flex items-center gap-1 cursor-pointer transition-colors ${
                        isLooping ? 'text-[#9382ff] font-bold' : 'text-[#928e9f] hover:text-[#f4f0ff]'
                      }`}
                    >
                      <Repeat className="w-3.5 h-3.5" />
                      <span>Lặp lại: {isLooping ? 'BẬT' : 'TẮT'}</span>
                    </button>
                  </div>

                  {/* Audio visualizer */}
                  <div className="mt-4 flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => toggleCurrentAudio(false)}
                      aria-label={isPlaying ? 'Dừng phát âm thanh' : 'Phát âm thanh'}
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#5046e4] to-[#9382ff] text-white shadow-[0_0_20px_rgba(147,130,255,0.4)] hover:scale-105 active:scale-95 transition-all cursor-pointer"
                    >
                      {isPlaying ? (
                        <Pause className="h-5 w-5 fill-currentColor" />
                      ) : (
                        <Play className="ml-0.5 h-5 w-5 fill-currentColor" />
                      )}
                    </button>

                    {/* Waveform Animation */}
                    <div className="flex flex-1 items-center gap-1 h-8 bg-[#10093a]/60 px-3 rounded-xl border border-[#9382ff]/15">
                      {[12, 22, 10, 26, 16, 22, 12, 20, 9, 24, 15, 20, 11, 25, 14, 18, 10, 22, 15, 12].map(
                        (height, index) => (
                          <span
                            key={index}
                            className={`w-1 rounded-full transition-all duration-200 ${
                              isPlaying
                                ? 'bg-[#9382ff] animate-pulse'
                                : 'bg-[#9382ff]/30'
                            }`}
                            style={{
                              height: isPlaying ? `${Math.max(6, (height * (index % 3 + 1)) % 28)}px` : `${height * 0.4}px`,
                            }}
                          />
                        )
                      )}
                    </div>

                    {/* Speed Selector */}
                    <div className="flex items-center gap-1 rounded-xl bg-[#10093a] p-1 border border-[#9382ff]/15">
                      {[0.7, 1.0, 1.2].map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => {
                            setPlaybackRate(rate);
                            if (isPlaying) {
                              playGermanSpeech(currentSentence.germanText, rate);
                            }
                          }}
                          className={`rounded-lg px-2 py-1 text-[11px] font-mono transition-all cursor-pointer ${
                            playbackRate === rate
                              ? 'bg-[#9382ff] text-[#0d0d19] font-bold shadow-xs'
                              : 'text-[#928e9f] hover:text-[#f4f0ff]'
                          }`}
                        >
                          {rate.toFixed(1)}x
                        </button>
                      ))}
                    </div>
                  </div>

                  {audioError && (
                    <div className="mt-2.5 flex items-center gap-1.5 text-xs text-rose-400 bg-rose-500/10 p-2 rounded-lg border border-rose-500/20">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{audioError}</span>
                    </div>
                  )}

                  <div className="mt-3 flex items-center justify-between text-xs text-[#a8a6b7]">
                    <button
                      type="button"
                      onClick={() => toggleCurrentAudio(false)}
                      className="hover:text-[#f4f0ff] flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3 text-[#9382ff]" />
                      <span>Nghe lại từ đầu</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleCurrentAudio(true)}
                      className="text-[#c8bfff] hover:text-white flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Phát âm chậm (0.75x)</span>
                    </button>
                  </div>
                </section>

                {/* MODE 1: DICTATION INTERACTION */}
                {selectedHearingMode === 'dictation' && (
                  <section className="rounded-2xl border border-[#9382ff]/20 bg-[#0d0d19] p-5 shadow-xl space-y-4">
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-[#f4f0ff] uppercase tracking-wider font-mono flex items-center gap-2">
                          <span>BÀI LÀM CỦA BẠN:</span>
                          <span className="text-[10px] text-[#918ea0] font-normal lowercase">
                            (nghe và gõ lại tiếng Đức)
                          </span>
                        </label>
                        {isChecked && (
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                              dictationResult && dictationResult.accuracy >= 90
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : dictationResult && dictationResult.accuracy >= 60
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            }`}
                          >
                            {dictationResult?.accuracy}% chính xác
                          </span>
                        )}
                      </div>

                      <textarea
                        value={currentAnswer}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDictationAnswers((prev) => ({
                            ...prev,
                            [currentSentenceIndex]: val,
                          }));
                          if (isChecked) {
                            setCheckedSentences((prev) => ({
                              ...prev,
                              [currentSentenceIndex]: false,
                            }));
                          }
                        }}
                        placeholder="Nghe audio và gõ lại câu tiếng Đức tại đây..."
                        rows={3}
                        className="mt-2 w-full rounded-xl bg-[#10093a]/80 border border-[#9382ff]/30 p-3.5 text-sm sm:text-base text-[#f4f0ff] placeholder-[#918ea0] outline-none focus:ring-2 focus:ring-[#9382ff] focus:border-transparent transition-all"
                      />
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => toggleCurrentAudio(false)}
                        className="text-xs text-[#a8a6b7] hover:text-[#f4f0ff] flex items-center gap-1 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-[#9382ff]" />
                        <span>Nghe lại audio</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (!currentAnswer.trim()) {
                            setAudioError('Vui lòng gõ câu bạn nghe được trước khi bấm Kiểm tra.');
                            return;
                          }
                          setCheckedSentences((prev) => ({
                            ...prev,
                            [currentSentenceIndex]: true,
                          }));
                        }}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#5046e4] to-[#9382ff] px-5 py-2.5 text-xs font-bold text-white shadow-[0_0_15px_rgba(147,130,255,0.3)] hover:opacity-95 transition-all cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{isChecked ? 'Kiểm tra lại' : 'Kiểm tra đáp án'}</span>
                      </button>
                    </div>

                    {/* Result comparison card when checked */}
                    {isChecked && dictationResult && (
                      <div className="rounded-xl border border-[#9382ff]/30 bg-[#10093a]/90 p-4 space-y-3 animate-fadeIn">
                        <div className="flex items-center justify-between border-b border-[#9382ff]/15 pb-2">
                          <span className="text-xs font-bold text-[#f4f0ff] font-display">
                            Đối chiếu kết quả chép chính tả:
                          </span>
                          <span className="text-xs text-[#c8bfff] font-mono">
                            Đúng {dictationResult.matchCount} / {dictationResult.totalWords} từ
                          </span>
                        </div>

                        {/* Word-by-word visual diff */}
                        <div className="leading-relaxed text-sm">
                          <p className="text-[10px] font-mono text-[#918ea0] uppercase">
                            BÀI CỦA BẠN SO VỚI CÂU GỐC:
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5 text-sm">
                            {dictationResult.diffs.map((d, i) => (
                              <span
                                key={i}
                                className={`px-2 py-0.5 rounded ${
                                  d.isMatch
                                    ? 'bg-emerald-500/20 text-emerald-300 font-medium'
                                    : 'bg-rose-500/20 text-rose-300 font-medium line-through'
                                }`}
                                title={!d.isMatch ? `Gốc: ${d.target}` : undefined}
                              >
                                {d.user || '___'}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Exact German sentence */}
                        <div className="pt-2 border-t border-[#9382ff]/10">
                          <p className="text-[10px] font-mono text-[#918ea0] uppercase">
                            CÂU ĐỨC CHÍNH XÁC:
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-emerald-300">
                            {currentSentence.germanText}
                          </p>
                          <p className="mt-0.5 text-xs text-[#a8a6b7]">
                            {currentSentence.vietnameseMeaning}
                          </p>
                        </div>

                        {/* Next sentence button */}
                        {currentSentenceIndex < sentences.length - 1 && (
                          <div className="pt-2 flex justify-end">
                            <button
                              type="button"
                              onClick={() => goToSentence(currentSentenceIndex + 1)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#5046e4] hover:bg-[#5f55ed] px-4 py-2 text-xs font-bold text-white transition-all cursor-pointer"
                            >
                              <span>Sang câu tiếp theo</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                )}

                {/* MODE 2: SHADOWING INTERACTION */}
                {selectedHearingMode === 'shadowing' && (
                  <section className="space-y-4">
                    {/* Sentence Model Card */}
                    <div className="rounded-2xl border border-[#9382ff]/20 bg-[#0d0d19] p-5 shadow-xl">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono uppercase text-[#9382ff] font-bold">
                          CÂU MẪU BẢN NGỮ:
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleCurrentAudio(true)}
                          className="text-xs text-[#c8bfff] hover:text-[#f4f0ff] flex items-center gap-1 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Phát âm chậm</span>
                        </button>
                      </div>

                      <p className="mt-3 text-lg sm:text-xl font-bold text-[#f4f0ff] leading-relaxed font-display">
                        {currentSentence.germanText}
                      </p>

                      <p className="mt-1 text-xs font-mono text-[#9382ff]/80">
                        {currentSentence.phonetic}
                      </p>

                      <p className="mt-2.5 text-xs sm:text-sm text-[#a8a6b7] border-t border-[#9382ff]/10 pt-2.5 leading-relaxed">
                        “{currentSentence.vietnameseMeaning}”
                      </p>
                    </div>

                    {/* Recording Area */}
                    <div className="rounded-2xl border border-[#9382ff]/20 bg-[#0d0d19] p-5 shadow-xl">
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-xl bg-[#10093a]/70 p-4 border border-[#9382ff]/20">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${
                              isPracticing
                                ? 'bg-rose-500/20 text-rose-400 ring-2 ring-rose-500 animate-pulse'
                                : 'bg-[#5046e4]/30 text-[#9382ff]'
                            }`}
                          >
                            <Mic className="w-6 h-6" />
                          </div>

                          <div>
                            <p className="text-sm font-bold text-[#f4f0ff]">
                              {isPracticing
                                ? `Đang luyện shadowing (${practiceSeconds}s/8s)...`
                                : shadowingCompleted[currentSentenceIndex]
                                ? 'Đã hoàn thành lượt luyện'
                                : 'Sẵn sàng luyện Shadowing (Nhại giọng)'}
                            </p>
                            <p className="text-xs text-[#a8a6b7]">
                              {isPracticing
                                ? 'Lặp lại câu mẫu trong thời gian luyện tập'
                                : 'Bắt đầu bộ đếm thời gian luyện theo câu mẫu'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleCurrentAudio(false)}
                            className="rounded-xl border border-[#9382ff]/20 px-3.5 py-2.5 text-xs font-semibold text-[#c8bfff] hover:bg-[#1f1650] cursor-pointer"
                          >
                            Nghe mẫu
                          </button>

                          <button
                            type="button"
                            onClick={toggleShadowingPractice}
                            className={`rounded-xl px-5 py-2.5 text-xs font-bold transition-all shadow-md cursor-pointer flex items-center gap-1.5 ${
                              isPracticing
                                ? 'bg-rose-500 text-white shadow-rose-500/40'
                                : 'bg-[#9382ff] text-[#0d0d19] shadow-[0_0_15px_rgba(147,130,255,0.4)]'
                            }`}
                          >
                            <Mic className="w-4 h-4" />
                            <span>{isPracticing ? 'Dừng luyện' : 'Bắt đầu luyện'}</span>
                          </button>
                        </div>
                      </div>

                      {shadowingCompleted[currentSentenceIndex] && (
                        <div className="mt-4 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3.5 flex items-center justify-between">
                          <div className="flex items-center gap-2 text-emerald-300 text-xs font-medium">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>
                              Đã hoàn thành lượt luyện. Hiện chưa có đánh giá phát âm tự động.
                            </span>
                          </div>

                          {currentSentenceIndex < sentences.length - 1 && (
                            <button
                              type="button"
                              onClick={() => goToSentence(currentSentenceIndex + 1)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#5046e4] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                            >
                              <span>Câu tiếp theo</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </section>
                )}
              </div>

              {/* Sidebar: Sentences / Questions list */}
              <aside className="h-fit rounded-2xl border border-[#9382ff]/20 bg-[#0d0d19] p-4 shadow-xl">
                <div className="flex items-center justify-between border-b border-[#9382ff]/10 pb-3">
                  <h2 className="font-bold text-sm text-[#f4f0ff] font-display flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#9382ff]" />
                    <span>Danh sách câu luyện tập</span>
                  </h2>
                  <span className="rounded-md bg-[#10093a] border border-[#9382ff]/20 px-2 py-0.5 text-[10px] font-mono text-[#c8bfff]">
                    {sentences.length} câu
                  </span>
                </div>

                <div className="mt-3 space-y-2">
                  {sentences.map((sent, idx) => {
                    const isCurrent = idx === currentSentenceIndex;
                    const hasAnswer = dictationAnswers[idx] && dictationAnswers[idx].trim().length > 0;
                    const hasShadowed = !!shadowingCompleted[idx];
                    const isDone = selectedHearingMode === 'dictation' ? hasAnswer : hasShadowed;

                    return (
                      <button
                        key={sent.id}
                        type="button"
                        onClick={() => goToSentence(idx)}
                        className={`w-full rounded-xl border p-3 text-left transition-all cursor-pointer ${
                          isCurrent
                            ? 'border-[#9382ff] bg-[#5046e4]/20 shadow-[0_0_12px_rgba(147,130,255,0.2)]'
                            : 'border-[#9382ff]/10 bg-[#10093a]/40 hover:border-[#9382ff]/30'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#f4f0ff]">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                isCurrent
                                  ? 'bg-[#9382ff] ring-2 ring-[#9382ff]/40'
                                  : isDone
                                  ? 'bg-emerald-400'
                                  : 'bg-[#555271]'
                              }`}
                            />
                            <span>Câu {String(idx + 1).padStart(2, '0')}</span>
                            <span className="text-[10px] text-[#918ea0] font-mono font-normal">
                              {sent.timeRange}
                            </span>
                          </div>

                          <span
                            className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded ${
                              isCurrent
                                ? 'bg-[#9382ff] text-[#0d0d19] font-bold'
                                : isDone
                                ? 'text-emerald-400 bg-emerald-500/10'
                                : 'text-[#928e9f]'
                            }`}
                          >
                            {isCurrent ? 'ĐANG LUYỆN' : isDone ? 'ĐÃ LUYỆN' : 'CHƯA LÀM'}
                          </span>
                        </div>

                        <p className="mt-1.5 text-[11px] text-[#a8a6b7] line-clamp-1">
                          {sent.germanText}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </aside>
            </div>
          )}

          {/* EXIT CONFIRMATION MODAL */}
          {showExitConfirm && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#030014]/85 p-4 backdrop-blur-sm"
              role="presentation"
            >
              <div
                role="dialog"
                aria-modal="true"
                className="w-full max-w-md rounded-2xl border border-[#9382ff]/30 bg-[#10093a] p-5 text-[#e3e0f3] shadow-[0_20px_80px_rgba(0,0,0,0.7)]"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-xl text-amber-300">
                    !
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#f4f0ff] font-display">
                      Thoát luyện tập?
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[#a8a6b7]">
                      Bạn có chắc muốn thoát bài học <strong>{lesson.title}</strong>? Bạn có thể quay lại bất cứ lúc nào.
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShowExitConfirm(false)}
                    className="flex-1 rounded-xl border border-[#9382ff]/20 px-4 py-2.5 text-xs font-bold text-[#c9c4d5] hover:bg-[#1f1e2b] transition-all cursor-pointer"
                  >
                    Ở lại luyện tập
                  </button>
                  <button
                    type="button"
                    onClick={confirmExitPractice}
                    className="flex-1 rounded-xl bg-gradient-to-r from-[#5046e4] to-[#9382ff] px-4 py-2.5 text-xs font-bold text-white shadow-[0_0_18px_rgba(147,130,255,0.25)] transition-all cursor-pointer"
                  >
                    Thoát
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }

    // 3. MAIN HÖREN DASHBOARD
    return (
      <div className="space-y-7 text-[#c9c4d5]">
        {/* Header Hero */}
        <div className="text-center max-w-3xl mx-auto">
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight cosmic-text-gradient font-display">
            Hören
          </h1>
          <p className="text-xs sm:text-sm text-[#a8a6b7] mt-3 leading-relaxed">
            Bài nghe và đề thi được tải từ thư viện nội dung.
          </p>
        </div>

        {catalogLoading && (
          <div className="reflect-panel rounded-2xl p-4 text-center text-sm text-[#a8a6b7]">
            Đang tải thư viện…
          </div>
        )}
        {catalogError && (
          <div className="reflect-panel rounded-2xl p-4 text-center text-sm text-rose-300">
            Không tải được thư viện: {catalogError}
          </div>
        )}

        {/* Sub-tab Navigation */}
        <div className="flex items-center justify-center">
          <div className="grid w-full max-w-[720px] grid-cols-3 rounded-2xl bg-[#10093a] p-1 border border-[#9382ff]/20 text-xs shadow-md">
            <button
              type="button"
              onClick={() => setHoerenSubTab('lessons')}
              className={`flex h-10 w-full items-center justify-center rounded-xl px-2 text-center font-bold transition-all cursor-pointer ${
                hoerenSubTab === 'lessons'
                  ? 'bg-gradient-to-r from-[#5046e4] to-[#9382ff] text-white shadow-[0_0_15px_rgba(147,130,255,0.3)]'
                  : 'text-[#918ea0] hover:text-[#f4f0ff]'
              }`}
            >
              <span>Luyện nghe chuyên sâu ({hearingLessons.length} bài)</span>
            </button>

            <button
              type="button"
              onClick={() => setHoerenSubTab('exams')}
              className={`flex h-10 w-full items-center justify-center rounded-xl px-2 text-center font-bold transition-all cursor-pointer ${
                hoerenSubTab === 'exams'
                  ? 'bg-gradient-to-r from-[#5046e4] to-[#9382ff] text-white shadow-[0_0_15px_rgba(147,130,255,0.3)]'
                  : 'text-[#918ea0] hover:text-[#f4f0ff]'
              }`}
            >
              <span>Đề thi thử Hören ({hoerenExams.length} đề)</span>
            </button>

            <button
              type="button"
              onClick={() => setHoerenSubTab('tips')}
              className={`flex h-10 w-full items-center justify-center rounded-xl px-2 text-center font-bold transition-all cursor-pointer ${
                hoerenSubTab === 'tips'
                  ? 'bg-gradient-to-r from-[#5046e4] to-[#9382ff] text-white shadow-[0_0_15px_rgba(147,130,255,0.3)]'
                  : 'text-[#918ea0] hover:text-[#f4f0ff]'
              }`}
            >
              <span>Chiến thuật ghi điểm</span>
            </button>
          </div>
        </div>

        {/* SUBTAB 1: LESSONS (LUYỆN NGHE CHUYÊN SÂU) */}
        {hoerenSubTab === 'lessons' && (
          <>
            {/* Spotlight Banner to Hören Test Exams */}
            <div className="reflect-panel rounded-2xl p-5 border border-[#9382ff]/30 bg-gradient-to-r from-[#1b104a] via-[#10093a] to-[#060317] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[#5046e4]/40 border border-[#9382ff]/40 text-[#c8bfff] flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(147,130,255,0.3)]">
                  <FileText className="w-6 h-6 text-[#9382ff]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-[#9382ff]/20 text-[#c8bfff] font-bold">
                      ĐỀ THI MẪU GOETHE &amp; TELC
                    </span>
                    <span className="text-[11px] text-emerald-400 font-mono font-medium">
                      ✓ Có sẵn {hoerenExams.length} bộ đề thi thử
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-[#f4f0ff] mt-1 font-display">
                    Bạn muốn thi thử trọn vẹn đề thi nghe Hören chuẩn format?
                  </h3>
                  <p className="text-xs text-[#a8a6b7] mt-0.5">
                    Làm bài thi Goethe B1, telc B1, Goethe A2 có bấm giờ thực tế, audio phát kèm và giải thích chi tiết.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setHoerenSubTab('exams')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#5046e4] to-[#9382ff] text-white text-xs font-bold shadow-[0_0_15px_rgba(147,130,255,0.4)] hover:opacity-95 transition-all cursor-pointer shrink-0"
              >
                <span>Xem &amp; Làm đề thi ngay</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Filter Panel */}
            <section className="reflect-panel rounded-2xl p-4 sm:p-5 space-y-4">
              {/* Row 1: Search & Status dropdown */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#918ea0]" />
                  <input
                    type="text"
                    value={lessonSearchQuery}
                    onChange={(e) => setLessonSearchQuery(e.target.value)}
                    placeholder="Tìm kiếm bài nghe theo tên bài, chủ đề..."
                    className="w-full pl-8 pr-3 py-2 text-xs bg-[#10093a] border border-[#9382ff]/20 rounded-xl text-[#f4f0ff] placeholder-[#918ea0] focus:outline-none focus:ring-1 focus:ring-[#9382ff]"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={hearingStatusFilter}
                    onChange={(e) => setHearingStatusFilter(e.target.value)}
                    className="bg-[#10093a] border border-[#9382ff]/20 rounded-xl px-4 py-2 text-xs text-[#f4f0ff] focus:outline-none"
                  >
                    <option value="all">Tất cả trạng thái</option>
                    <option value="in-progress">Đang học</option>
                    <option value="not-started">Chưa học</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Chips */}
              <div className="border-t border-[#9382ff]/10 pt-3.5 space-y-3">
                {/* Level chips */}
                <div className="flex min-h-7 flex-wrap items-center gap-1.5 text-[10px] font-mono uppercase text-[#918ea0]">
                  <span className="w-[72px] shrink-0 font-bold">CẤP ĐỘ:</span>
                  {['all', 'a1', 'a2', 'b1', 'b2'].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setHearingLevelFilter(lvl)}
                      className={`inline-flex h-7 items-center justify-center whitespace-nowrap rounded-full px-3 text-[10px] font-mono cursor-pointer transition-all ${
                        hearingLevelFilter === lvl
                          ? 'bg-[#9382ff] text-[#030014] font-bold shadow-xs'
                          : 'bg-[#10093a] border border-[#9382ff]/15 text-[#a8a6b7] hover:text-[#f4f0ff]'
                      }`}
                    >
                      {lvl === 'all' ? 'Tất cả' : lvl.toUpperCase()}
                    </button>
                  ))}
                </div>

                {/* Media type chips */}
                <div className="flex min-h-7 flex-wrap items-center gap-1.5 text-[10px] font-mono uppercase text-[#918ea0]">
                  <span className="w-[72px] shrink-0 font-bold">LOẠI BÀI:</span>
                  {[
                    { value: 'all', label: `Tất cả (${hearingLessons.length})` },
                    { value: 'VIDEO', label: `Video (${hearingVideoCount})` },
                    { value: 'AUDIO', label: `Audio (${hearingAudioCount})` },
                  ].map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => setHearingTypeFilter(t.value)}
                      className={`inline-flex h-7 items-center justify-center whitespace-nowrap rounded-full px-3 text-[10px] font-mono cursor-pointer transition-all ${
                        hearingTypeFilter === t.value
                          ? 'bg-[#9382ff] text-[#030014] font-bold shadow-xs'
                          : 'bg-[#10093a] border border-[#9382ff]/15 text-[#a8a6b7] hover:text-[#f4f0ff]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* Topic chips */}
                <div className="flex min-h-7 flex-wrap items-center gap-1.5 text-[10px] font-mono uppercase text-[#918ea0]">
                  <span className="w-[72px] shrink-0 font-bold">CHỦ ĐỀ:</span>
                  {[
                    'all',
                    'Goethe',
                    'telc',
                    'Daily Conversations',
                    'Cartoon & Anime',
                    'Phỏng vấn đường phố',
                  ].map((top) => (
                    <button
                      key={top}
                      type="button"
                      onClick={() => setHearingTopicFilter(top)}
                      className={`inline-flex h-7 items-center justify-center whitespace-nowrap rounded-full px-3 text-[10px] font-mono cursor-pointer transition-all ${
                        hearingTopicFilter === top
                          ? 'bg-[#9382ff] text-[#030014] font-bold shadow-xs'
                          : 'bg-[#10093a] border border-[#9382ff]/15 text-[#a8a6b7] hover:text-[#f4f0ff]'
                      }`}
                    >
                      {top === 'all' ? 'Tất cả chủ đề' : top}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Hearing Lessons Grid */}
            {filteredHearingLessons.length > 0 ? (
              <div className="space-y-4">
                {filteredHearingLessons.map((item) => (
                  <article
                    key={item.id}
                    className="reflect-panel rounded-2xl overflow-hidden flex flex-col md:flex-row hover:border-[#9382ff]/40 transition-all duration-300 shadow-lg group"
                  >
                    {/* Visual Card Cover */}
                    <div
                      className={`md:w-60 min-h-36 bg-gradient-to-br ${item.color} p-5 flex flex-col justify-between relative`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#060317]/80 text-[#f4f0ff]">
                          {item.level}
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleLessonBookmark?.(item.id)}
                          className="text-[#a8a6b7] hover:text-[#f4f0ff] cursor-pointer"
                          title="Lưu bài nghe"
                        >
                          <Bookmark className="w-4 h-4" fill={item.saved ? 'currentColor' : 'none'} />
                        </button>
                      </div>

                      <div className="flex flex-col items-center gap-1.5 my-3">
                        <button
                          type="button"
                          onClick={() => {
                            openHearingLesson(item);
                          }}
                          className="w-12 h-12 rounded-full bg-[#060317]/80 group-hover:scale-110 flex items-center justify-center text-[#f4f0ff] shadow-xl transition-transform cursor-pointer border border-white/20"
                        >
                          <Play className="w-5 h-5 ml-0.5 fill-currentColor text-[#9382ff]" />
                        </button>
                        <span className="text-[10px] font-mono tracking-widest text-[#c8bfff] uppercase">
                          STUDIO {item.type}
                        </span>
                      </div>

                      <div className="flex justify-between text-[10px] text-[#928e9f]">
                        <span>
                          <Volume2 className="w-3 h-3 inline mr-1" />
                          3,812 lượt học
                        </span>
                        <span className="text-[#f4f0ff] font-mono">{item.type}</span>
                      </div>
                    </div>

                    {/* Content Body */}
                    <div className="flex-1 p-5 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                          <span className="text-[#c8bfff]">
                            {item.completedModes > 0
                              ? `Đang học: ${item.completedModes}/${item.totalModes} phương pháp`
                              : 'Chưa học'}
                          </span>
                          <span className="text-[#928e9f]">{item.target}</span>
                        </div>

                        <h2 className="text-lg font-bold text-[#f4f0ff] mt-2 font-display">
                          {item.title}
                        </h2>
                        <p className="text-xs text-[#a8a6b7] mt-1.5 leading-relaxed">
                          {item.description}
                        </p>

                        <div className="mt-3.5 h-1.5 rounded-full bg-[#10093a] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#5046e4] to-[#9382ff]"
                            style={{
                              width: `${(item.completedModes / Math.max(item.totalModes, 1)) * 100}%`,
                            }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 border-t border-[#9382ff]/10 pt-3">
                        <span className="text-xs text-[#a8a6b7]">
                          <Clock className="w-3.5 h-3.5 inline mr-1 text-[#9382ff]" />
                          {item.duration}
                          <span className="mx-2">·</span>
                          <Video className="w-3.5 h-3.5 inline mr-1 text-[#9382ff]" />
                          {item.sentences?.length || item.questionsCount} câu luyện tập
                        </span>

                        <button
                          type="button"
                          onClick={() => {
                            openHearingLesson(item);
                          }}
                          className="rounded-xl bg-gradient-to-r from-[#5046e4] to-[#9382ff] px-5 py-2 text-xs font-bold text-white shadow-[0_0_15px_rgba(80,70,228,0.4)] hover:opacity-95 transition-all cursor-pointer flex items-center gap-1.5"
                        >
                          <span>{item.completedModes > 0 ? 'Tiếp tục luyện nghe' : 'Bắt đầu luyện nghe'}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="reflect-panel rounded-2xl p-10 text-center max-w-md mx-auto my-6">
                <Search className="w-10 h-10 text-[#918ea0] mx-auto mb-3 opacity-60" />
                <h3 className="text-base font-bold text-[#f4f0ff] font-display">
                  Không tìm thấy bài nghe phù hợp
                </h3>
                <p className="text-xs text-[#a8a6b7] mt-1 mb-4">
                  Thử tìm với từ khóa khác hoặc xóa bộ lọc để hiển thị đầy đủ thư viện bài nghe.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setHearingLevelFilter('all');
                    setHearingTypeFilter('all');
                    setHearingTopicFilter('all');
                    setHearingStatusFilter('all');
                    setLessonSearchQuery('');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5046e4] text-white text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Đặt lại bộ lọc</span>
                </button>
              </div>
            )}
          </>
        )}

        {/* SUBTAB 2: EXAMS (ĐỀ THI THỬ HÖREN GOETHE & TELC) */}
        {hoerenSubTab === 'exams' && (
          <div className="space-y-6">
            <div className="reflect-panel rounded-2xl p-6 border border-[#9382ff]/20 bg-gradient-to-r from-[#10093a] to-[#060317]">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#5046e4]/30 border border-[#9382ff]/30 text-[#9382ff] flex items-center justify-center font-bold">
                  <Headphones className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-[#f4f0ff] font-display">
                    Đề thi thử Nghe hiểu (Hörverstehen) Goethe &amp; telc
                  </h2>
                  <p className="text-xs text-[#a8a6b7] mt-0.5">
                    Mô phỏng 100% định dạng đề thi thực tế với audio giọng chuẩn bản ngữ, tự động tính giờ và giải thích chi tiết đáp án.
                  </p>
                </div>
              </div>
            </div>

            {hoerenExams.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {hoerenExams.map((exam) => (
                  <div
                    key={exam.id}
                    className="reflect-panel rounded-2xl p-6 border border-[#9382ff]/20 flex flex-col justify-between gap-4 hover:border-[#9382ff]/50 transition-all shadow-xl"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#5046e4]/30 text-[#c8bfff] font-mono text-[11px] font-bold uppercase">
                          {(exam.theme ?? exam.provider ?? 'goethe').toUpperCase()} · {exam.badge}
                        </span>
                        <span className="text-xs text-[#918ea0] font-mono">
                          ⏱ {exam.durationMinutes} phút · {exam.questionsCount} câu hỏi
                        </span>
                      </div>

                      <h3 className="text-base sm:text-lg font-bold text-[#f4f0ff] mt-3 font-display">
                        {exam.title}
                      </h3>
                      <p className="text-xs text-[#a8a6b7] mt-1.5 leading-relaxed line-clamp-3">
                        {exam.description}
                      </p>

                      <div className="mt-4 rounded-xl bg-[#10093a]/60 p-3 border border-[#9382ff]/10">
                        <span className="text-[10px] font-mono text-[#918ea0] uppercase block">
                          CÁC PHẦN THI (TEILE):
                        </span>
                        <div className="mt-1.5 space-y-1">
                          {exam.parts.map((p) => (
                            <div key={p.partNumber} className="text-xs text-[#e3e0f3] flex items-center gap-1.5">
                              <span className="text-[#9382ff] font-bold font-mono">▸</span>
                              <span>{p.partTitle}</span>
                              <span className="text-[10px] text-[#918ea0] font-mono">
                                ({p.questions.length} câu)
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-[#9382ff]/10 pt-4 flex items-center justify-between gap-3">
                      <span className="text-xs font-mono text-[#9382ff]">
                        {exam.targetScoreText}
                      </span>

                      <button
                        type="button"
                        onClick={() => onStartExam?.(exam)}
                        className="rounded-xl bg-gradient-to-r from-[#5046e4] to-[#9382ff] px-5 py-2.5 text-xs font-bold text-white shadow-[0_0_15px_rgba(147,130,255,0.35)] hover:opacity-95 transition-all cursor-pointer flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5 ml-0.5" />
                        <span>Làm bài thi thử</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#a8a6b7] text-center">Đang cập nhật thêm đề thi nghe...</p>
            )}
          </div>
        )}

        {/* SUBTAB 3: TIPS (CHIẾN THUẬT GHI ĐIỂM) */}
        {hoerenSubTab === 'tips' && (
          <LessonsCatalogView
            skill="hoeren"
            title="Chiến thuật Hören"
            lessons={strategyLessons}
            loading={catalogLoading}
            error={catalogError}
            onOpenLesson={(lesson) => onOpenLesson?.(lesson.id)}
            onToggleBookmark={(lessonId) => onToggleLessonBookmark?.(lessonId)}
          />
        )}
      </div>
    );
};
