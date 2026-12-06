import React from 'react';
import { Bookmark, BookOpen, Clock, Play } from 'lucide-react';
import type { LessonDoc, UserContentStateView } from '@tiengduc/api-contracts';
import type { ExamSkill } from '../types';

interface LessonsCatalogViewProps {
  skill: ExamSkill;
  title?: string;
  loading?: boolean;
  error?: string | null;
  hideHeader?: boolean;
  lessons: (LessonDoc & { user: UserContentStateView | null })[];
  onOpenLesson: (lesson: LessonDoc & { user: UserContentStateView | null }) => void;
  onToggleBookmark: (lessonId: string) => void;
}

const skillNames: Record<ExamSkill, string> = {
  lesen: 'Lesen',
  hoeren: 'Hören',
  schreiben: 'Schreiben',
  sprechen: 'Sprechen',
};

const trackNames: Record<string, string> = {
  practice: 'Luyện tập',
  strategy: 'Mẹo',
  vocabulary: 'Từ vựng',
  grammar: 'Ngữ pháp',
  culture: 'Văn hóa',
};

export const LessonsCatalogView: React.FC<LessonsCatalogViewProps> = ({
  skill,
  title,
  loading = false,
  error = null,
  hideHeader = false,
  lessons,
  onOpenLesson,
  onToggleBookmark,
}) => (
  <section className="space-y-6">
    {!hideHeader && (
      <header className="mx-auto max-w-3xl text-center">
        <h1 className="cosmic-text-gradient font-display text-3xl font-black sm:text-5xl">
          {title ?? `${skillNames[skill]} – Lektionen`}
        </h1>
      </header>
    )}
    {loading ? (
      <div className="reflect-panel mx-auto max-w-xl rounded-2xl p-10 text-center text-sm text-[#a8a6b7]">
        Đang tải nội dung…
      </div>
    ) : error ? (
      <div className="reflect-panel mx-auto max-w-xl rounded-2xl p-10 text-center">
        <h2 className="font-bold text-[#f4f0ff]">Không tải được nội dung</h2>
        <p className="mt-2 text-sm text-[#a8a6b7]">{error}</p>
      </div>
    ) : lessons.length ? (
      <div className="grid gap-4 md:grid-cols-2">
        {lessons.map((lesson) => (
          <article key={lesson.id} className="reflect-panel rounded-2xl border border-[#9382ff]/20 p-5">
            <div className="flex items-start justify-between gap-3">
              <span className="rounded-full bg-[#5046e4]/30 px-2.5 py-1 text-xs font-bold uppercase text-[#c8bfff]">
                {lesson.level} · {trackNames[lesson.track] ?? lesson.track}
              </span>
              <button type="button" aria-label="Lưu bài học" onClick={() => onToggleBookmark(lesson.id)} className="text-[#9382ff]">
                <Bookmark className="h-4 w-4" fill={lesson.user?.saved ? 'currentColor' : 'none'} />
              </button>
              <span className="text-xs text-[#a8a6b7]">
                {lesson.user?.status === 'completed'
                  ? 'Abgeschlossen'
                  : lesson.user?.status === 'in-progress' ? 'Đang học' : 'Chưa học'}
              </span>
            </div>
            <h2 className="mt-4 text-lg font-bold text-[#f4f0ff]">{lesson.title}</h2>
            <p className="mt-2 text-sm leading-6 text-[#a8a6b7]">{lesson.description.vi}</p>
            <div className="mt-4 flex items-center justify-between border-t border-[#9382ff]/10 pt-4">
              <span className="inline-flex items-center gap-2 text-xs text-[#a8a6b7]">
                <Clock className="h-4 w-4 text-[#9382ff]" />
                {lesson.estimatedMinutes} phút · {lesson.stats.blockCount} phần
              </span>
              <button
                type="button"
                onClick={() => onOpenLesson(lesson)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#5046e4] to-[#9382ff] px-4 py-2 text-xs font-bold text-white"
              >
                {lesson.user?.status === 'in-progress' ? 'Tiếp tục' : 'Bắt đầu'}
                <Play className="h-3.5 w-3.5" />
              </button>
            </div>
          </article>
        ))}
      </div>
    ) : (
      <div className="reflect-panel mx-auto max-w-xl rounded-2xl p-10 text-center">
        <BookOpen className="mx-auto mb-3 h-10 w-10 text-[#9382ff]" />
        <h2 className="font-bold text-[#f4f0ff]">Chưa có bài học nào được xuất bản</h2>
        <p className="mt-2 text-sm text-[#a8a6b7]">Các bài học của kỹ năng này sẽ hiển thị tại đây.</p>
      </div>
    )}
  </section>
);
