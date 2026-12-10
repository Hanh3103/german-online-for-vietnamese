import React from 'react';
import { Bookmark, BookOpen, CheckCircle2, Clock, FileText, Play } from 'lucide-react';
import type { LessonDoc, UserContentStateView } from '@tiengduc/api-contracts';

interface LessonsCatalogViewProps {
  title?: string;
  loading?: boolean;
  error?: string | null;
  hideHeader?: boolean;
  lessons: (LessonDoc & { user: UserContentStateView | null })[];
  onOpenLesson: (lesson: LessonDoc & { user: UserContentStateView | null }) => void;
  onToggleBookmark: (lessonId: string) => void;
}

const trackNames: Record<string, string> = {
  practice: 'Luyện tập',
  vocabulary: 'Từ vựng',
  grammar: 'Ngữ pháp',
};

export const LessonsCatalogView: React.FC<LessonsCatalogViewProps> = ({
  title,
  loading = false,
  error = null,
  hideHeader = false,
  lessons,
  onOpenLesson,
  onToggleBookmark,
}) => {
  return (
    <section className="space-y-6">
      {!hideHeader && title && (
        <header className="mx-auto max-w-3xl text-center">
          <h1 className="cosmic-text-gradient font-display text-3xl font-black sm:text-5xl">
            {title}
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
          {lessons.map((lesson) => {
            const status = lesson.user?.status ?? 'not-started';
            const progress = lesson.user?.progress?.percentage ?? 0;
            const statusLabel =
              status === 'completed' ? 'Đã hoàn thành' : status === 'in-progress' ? 'Đang học' : 'Chưa học';
            const statusClass =
              status === 'completed'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25'
                : status === 'in-progress'
                  ? 'bg-amber-500/15 text-amber-200 border-amber-500/25'
                  : 'bg-[#10093a] text-[#a8a6b7] border-[#9382ff]/15';

            return (
              <article
                key={lesson.id}
                className="reflect-panel group flex flex-col rounded-2xl border border-[#9382ff]/20 p-5 transition-all hover:-translate-y-0.5 hover:border-[#9382ff]/45 hover:shadow-[0_8px_30px_rgba(80,70,228,0.18)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[#5046e4] px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-white">
                      {lesson.level}
                    </span>
                    <span className="rounded-md border border-[#9382ff]/20 bg-[#10093a] px-2 py-0.5 text-[11px] font-semibold text-[#c8bfff]">
                      {trackNames[lesson.track] ?? lesson.track}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusClass}`}>
                      {status === 'completed' && <CheckCircle2 className="h-3 w-3" />}
                      {statusLabel}
                      {status === 'in-progress' && <span className="text-[#c8bfff]">· {progress}%</span>}
                    </span>
                    {status === 'in-progress' && (
                      <div className="h-1.5 w-14 overflow-hidden rounded-full bg-[#10093a]" aria-hidden="true">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#5046e4] to-[#9382ff]"
                          style={{ width: `${Math.max(6, progress)}%` }}
                        />
                      </div>
                    )}
                    <button
                      type="button"
                      aria-label="Lưu bài học"
                      onClick={() => onToggleBookmark(lesson.id)}
                      className="rounded-lg p-1.5 text-[#918ea0] transition-colors hover:bg-[#9382ff]/10 hover:text-[#9382ff]"
                    >
                      <Bookmark className="h-4 w-4" fill={lesson.user?.saved ? '#9382ff' : 'none'} stroke={lesson.user?.saved ? '#9382ff' : 'currentColor'} />
                    </button>
                  </div>
                </div>

                <h2 className="mt-4 text-lg font-bold leading-snug text-[#f4f0ff] group-hover:text-[#d7cfff]">
                  {lesson.title}
                </h2>

                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#a8a6b7]">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#9382ff]" />
                    {lesson.estimatedMinutes} phút
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5 text-[#9382ff]" />
                    {lesson.stats.exerciseCount > 0 ? `${lesson.stats.exerciseCount} câu hỏi` : `${lesson.stats.blockCount} phần`}
                  </span>
                  {lesson.theme && (
                    <span className="rounded-md bg-[#10093a]/80 px-2 py-0.5 text-[11px] text-[#918ea0]">
                      {lesson.theme}
                    </span>
                  )}
                </div>



                <div className="mt-5 flex items-center justify-between border-t border-[#9382ff]/10 pt-4">
                  <span className="text-[11px] text-[#918ea0]">
                    {status === 'completed' ? 'Bạn đã hoàn thành bài này' : status === 'in-progress' ? 'Tiếp tục từ nơi bạn dừng' : 'Sẵn sàng luyện tập'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenLesson(lesson)}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#5046e4] to-[#9382ff] px-4 py-2 text-xs font-bold text-white shadow-[0_0_14px_rgba(80,70,228,0.25)] transition-all hover:brightness-110"
                  >
                    {status === 'in-progress' ? 'Tiếp tục' : status === 'completed' ? 'Làm lại' : 'Bắt đầu'}
                    <Play className="h-3.5 w-3.5 fill-current" />
                  </button>
                </div>
              </article>
            );
          })}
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
};
