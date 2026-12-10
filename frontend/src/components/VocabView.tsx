import React, { useState } from 'react';
import {
  Volume2,
  Bookmark,
  Search,
  RotateCw,
} from 'lucide-react';
import type { LessonDoc, UserContentStateView } from '@tiengduc/api-contracts';
import { VocabItem } from '../types';
import { LessonsCatalogView } from './LessonsCatalogView';

type CatalogLesson = LessonDoc & { user: UserContentStateView | null };

interface VocabViewProps {
  vocabList: VocabItem[];
  onToggleVocabBookmark: (id: string) => void;
  lessons?: CatalogLesson[];
  lessonsLoading?: boolean;
  lessonsError?: string | null;
  onOpenLesson?: (lesson: CatalogLesson) => void;
  onToggleLessonBookmark?: (lessonId: string) => void;
}

export const VocabView: React.FC<VocabViewProps> = ({
  vocabList,
  onToggleVocabBookmark,
  lessons = [],
  lessonsLoading = false,
  lessonsError = null,
  onOpenLesson = () => {},
  onToggleLessonBookmark = () => {},
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const [isFlashcardMode, setIsFlashcardMode] = useState(false);
  const [flashcardIndex, setFlashcardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const filteredVocab = vocabList.filter((item) => {
    const matchesSearch =
      item.word.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.meaningVi.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.topic.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesLevel =
      selectedLevel === 'all' || item.level.toLowerCase() === selectedLevel.toLowerCase();
    return matchesSearch && matchesLevel;
  });

  const speak = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'de-DE';
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  const currentFlashcard = filteredVocab[flashcardIndex] || filteredVocab[0];

  return (
    <div className="space-y-8">
      {/* Vocabulary lessons published with track "vocabulary" */}
      {lessons.length > 0 && (
        <section className="space-y-4">
          <div>
            <h3 className="text-xl sm:text-2xl font-black text-[#f4f0ff] font-display">
              Bài học từ vựng
            </h3>
            <p className="text-xs sm:text-sm text-[#a8a6b7] mt-1">
              Bài học chuyên sâu về từ vựng theo chủ đề và cấp độ.
            </p>
          </div>
          <LessonsCatalogView
            hideHeader
            loading={lessonsLoading}
            error={lessonsError}
            lessons={lessons}
            onOpenLesson={onOpenLesson}
            onToggleBookmark={onToggleLessonBookmark}
          />
        </section>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-[#f4f0ff] font-display">
            Sổ Từ Vựng Thi (Wortschatz)
          </h2>
          <p className="text-xs sm:text-sm text-[#a8a6b7] mt-1">
            Các từ bạn đã lưu từ bài kiểm tra và bài học, kèm nghĩa, ví dụ và phát âm.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setIsFlashcardMode(!isFlashcardMode);
              setIsFlipped(false);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              isFlashcardMode
                ? 'bg-[#9382ff] text-[#030014] shadow-[0_0_15px_rgba(147,130,255,0.4)]'
                : 'bg-[#10093a] text-[#f4f0ff] border border-[#9382ff]/20 hover:bg-[#1a0f5a]'
            }`}
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>{isFlashcardMode ? 'Xem danh sách' : 'Chế độ Flashcard'}</span>
          </button>
        </div>
      </div>

      {/* Filter bar */}
      <div className="reflect-panel p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#918ea0]" />
          <input
            type="text"
            placeholder="Tìm theo từ, nghĩa, chủ đề..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#10093a] border border-[#9382ff]/20 rounded-xl text-[#f4f0ff] placeholder-[#918ea0] focus:outline-none focus:ring-1 focus:ring-[#9382ff]"
          />
        </div>

        {/* Level Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
          {['all', 'a1', 'a2', 'b1', 'b2', 'c1'].map((lvl) => (
            <button
              key={lvl}
              onClick={() => setSelectedLevel(lvl)}
              className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                selectedLevel === lvl
                  ? 'bg-[#9382ff] text-[#030014] shadow-[0_0_12px_rgba(147,130,255,0.4)]'
                  : 'bg-[#10093a] text-[#a8a6b7] hover:text-[#f4f0ff] border border-[#9382ff]/15'
              }`}
            >
              {lvl === 'all' ? 'Tất cả' : lvl.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Flashcard Mode View */}
      {isFlashcardMode && filteredVocab.length > 0 ? (
        <div className="max-w-md mx-auto my-6 text-center space-y-4">
          <div
            onClick={() => setIsFlipped(!isFlipped)}
            className="reflect-panel rounded-3xl p-8 min-h-[260px] flex flex-col justify-between cursor-pointer border border-[#9382ff]/30 shadow-2xl transition-all duration-300 hover:border-[#9382ff]/60 relative select-none"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#5046e4]/40 text-[#9382ff] uppercase">
                {currentFlashcard.level} • {currentFlashcard.topic}
              </span>
              <span className="text-[11px] font-mono text-[#918ea0]">
                {flashcardIndex + 1} / {filteredVocab.length}
              </span>
            </div>

            <div className="my-auto py-6">
              {!isFlipped ? (
                <div>
                  <h3 className="text-3xl font-black text-[#f4f0ff] font-display">
                    {currentFlashcard.word}
                  </h3>
                  {currentFlashcard.plural && currentFlashcard.plural !== '-' && (
                    <p className="text-xs font-mono text-[#918ea0] mt-1">
                      Plural: {currentFlashcard.plural}
                    </p>
                  )}
                  <p className="text-xs text-[#9382ff] mt-4 flex items-center justify-center gap-1">
                    <RotateCw className="w-3.5 h-3.5" /> Bấm để lật xem nghĩa tiếng Việt
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <span className="text-xs text-[#918ea0] uppercase tracking-wider block">
                    Ý nghĩa tiếng Việt:
                  </span>
                  <h3 className="text-2xl font-bold text-[#f4f0ff] font-display">
                    {currentFlashcard.meaningVi}
                  </h3>
                  <div className="text-xs text-[#a8a6b7] bg-[#10093a]/60 p-3 rounded-xl border border-[#9382ff]/15 text-left">
                    <p className="italic text-[#f4f0ff]">„{currentFlashcard.exampleDe}“</p>
                    <p className="text-[11px] text-[#918ea0] mt-1">
                      {currentFlashcard.exampleVi}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#9382ff]/10">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  speak(currentFlashcard.word);
                }}
                className="p-2 rounded-lg bg-[#10093a] text-[#9382ff] hover:text-[#f4f0ff] text-xs font-medium border border-[#9382ff]/20 flex items-center gap-1.5"
              >
                <Volume2 className="w-4 h-4" />
                <span>Phát âm</span>
              </button>
              <span className="text-[11px] text-[#918ea0]">Bấm thẻ để lật</span>
            </div>
          </div>

          {/* Flashcard Next/Prev Controls */}
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={() => {
                setFlashcardIndex((i) => Math.max(0, i - 1));
                setIsFlipped(false);
              }}
              disabled={flashcardIndex === 0}
              className="px-4 py-2 rounded-[5px] bg-[#10093a] border border-[#9382ff]/20 text-xs font-bold text-[#f4f0ff] disabled:opacity-40 cursor-pointer"
            >
              Từ trước
            </button>
            <button
              onClick={() => {
                setFlashcardIndex((i) =>
                  Math.min(filteredVocab.length - 1, i + 1)
                );
                setIsFlipped(false);
              }}
              disabled={flashcardIndex >= filteredVocab.length - 1}
              className="px-4 py-2 rounded-[5px] bg-[#5046e4] text-white text-xs font-bold disabled:opacity-40 shadow-[0_0_12px_rgba(80,70,228,0.4)] cursor-pointer"
            >
              Từ tiếp theo
            </button>
          </div>
        </div>
      ) : (
        /* Regular Vocabulary Grid */
        filteredVocab.length ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredVocab.map((item) => (
            <div
              key={item.id}
              className="reflect-panel reflect-panel-hover p-4 sm:p-5 rounded-2xl flex flex-col justify-between gap-3 transition-all"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#5046e4]/30 text-[#9382ff] border border-[#9382ff]/20">
                      {item.level}
                    </span>
                    <span className="text-[11px] font-mono text-[#918ea0]">
                      {item.topic}
                    </span>
                  </div>

                  <button
                    onClick={() => onToggleVocabBookmark(item.id)}
                    className="text-[#918ea0] hover:text-[#9382ff] transition-colors cursor-pointer"
                    title={item.bookmarked ? 'Bỏ lưu' : 'Lưu từ'}
                  >
                    <Bookmark
                      className="w-4 h-4"
                      fill={item.bookmarked ? '#9382ff' : 'none'}
                      stroke={item.bookmarked ? '#9382ff' : 'currentColor'}
                    />
                  </button>
                </div>

                <div className="flex items-baseline gap-2 mt-1">
                  <h4 className="text-lg font-bold text-[#f4f0ff] font-display">
                    {item.word}
                  </h4>
                  {item.plural && item.plural !== '-' && (
                    <span className="text-xs font-mono text-[#918ea0]">
                      (Pl: {item.plural})
                    </span>
                  )}
                  <button
                    onClick={() => speak(item.word)}
                    className="text-[#9382ff] hover:text-white transition-colors cursor-pointer ml-1"
                    title="Nghe phát âm"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <p className="text-xs sm:text-sm font-semibold text-[#9382ff] mt-1">
                  {item.meaningVi}
                </p>

                {item.exampleDe && (
                  <div className="mt-2.5 p-2.5 rounded-xl bg-[#10093a]/40 border border-[#9382ff]/10 text-xs">
                    <p className="text-[#f4f0ff] italic">„{item.exampleDe}“</p>
                    <p className="text-[11px] text-[#918ea0] mt-0.5">
                      {item.exampleVi}
                    </p>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
        ) : (
          <div className="reflect-panel rounded-2xl p-10 text-center">
            <h3 className="font-bold text-[#f4f0ff]">Chưa có từ vựng đã lưu</h3>
            <p className="mt-2 text-sm text-[#a8a6b7]">
              Lưu từ mới trong bài học hoặc bài kiểm tra để thêm vào sổ từ vựng.
            </p>
          </div>
        )
      )}

    </div>
  );
};
