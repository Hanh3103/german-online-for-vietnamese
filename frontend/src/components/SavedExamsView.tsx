import React from 'react';
import { Bookmark, Sparkles } from 'lucide-react';
import type { LessonDoc, UserContentStateView } from '@tiengduc/api-contracts';
import { ExamViewModel } from '../types';
import { ExamCard } from './ExamCard';

interface SavedExamsViewProps {
  exams: ExamViewModel[];
  lessons: (LessonDoc & { user: UserContentStateView | null })[];
  onToggleBookmark: (examId: string) => void;
  onToggleLessonBookmark: (lessonId: string) => void;
  onOpenExamModal: (exam: ExamViewModel) => void;
  onOpenLesson: (lesson: LessonDoc & { user: UserContentStateView | null }) => void;
  onGoToAllExams: () => void;
}

export const SavedExamsView: React.FC<SavedExamsViewProps> = ({
  exams,
  lessons,
  onToggleBookmark,
  onToggleLessonBookmark,
  onOpenExamModal,
  onOpenLesson,
  onGoToAllExams,
}) => {
  const savedExams = exams.filter((t) => t.saved);
  const savedLessons = lessons.filter((lesson) => lesson.user?.saved);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-[#f4f0ff] font-display">
            Bộ Đề Đã Lưu (Gespeicherte Prüfungen)
          </h2>
          <p className="text-xs sm:text-sm text-[#a8a6b7] mt-1">
            Danh sách các đề thi bạn đã đánh dấu để ôn luyện lại trước ngày thi.
          </p>
        </div>
        <span className="self-start sm:self-auto px-3 py-1 rounded-full text-xs font-mono font-bold bg-[#9382ff]/20 text-[#f4f0ff] border border-[#9382ff]/30">
          {savedExams.length} đề · {savedLessons.length} bài học
        </span>
      </div>

      {savedExams.length > 0 || savedLessons.length > 0 ? (
        <div className="gap-6 flex-col flex">
          {savedExams.map((exam) => (
            <ExamCard
              key={exam.id}
              exam={exam}
              onToggleBookmark={onToggleBookmark}
              onOpenExamModal={onOpenExamModal}
            />
          ))}
          {savedLessons.map((lesson) => (
            <article key={lesson.id} className="reflect-panel rounded-2xl border border-[#9382ff]/20 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-bold uppercase text-[#c8bfff]">
                    {lesson.skill ?? 'lesson'} · {lesson.level}
                  </span>
                  <h3 className="mt-2 font-bold text-[#f4f0ff]">{lesson.title}</h3>
                  <p className="mt-1 text-sm text-[#a8a6b7]">{lesson.description.vi}</p>
                </div>
                <button type="button" onClick={() => onToggleLessonBookmark(lesson.id)} className="text-[#9382ff]" aria-label="Bỏ lưu bài học">
                  <Bookmark className="h-4 w-4" fill="currentColor" />
                </button>
              </div>
              <button type="button" onClick={() => onOpenLesson(lesson)} className="mt-4 rounded-lg bg-[#5046e4] px-4 py-2 text-xs font-bold text-white">
                Mở bài học
              </button>
            </article>
          ))}
        </div>
      ) : (
        <div className="reflect-panel rounded-2xl p-10 text-center max-w-xl mx-auto my-8">
          <Bookmark className="w-12 h-12 text-[#918ea0] mx-auto mb-3 opacity-60" />
          <h3 className="text-base font-bold text-[#f4f0ff] font-display">
            Chưa có đề thi nào được lưu
          </h3>
          <p className="text-xs text-[#a8a6b7] mt-1 mb-5">
            Bấm vào biểu tượng bookmark trên mỗi thẻ đề thi để lưu vào danh sách học lại
            sau này.
          </p>
          <button
            onClick={onGoToAllExams}
            className="px-5 py-2.5 rounded-[5px] bg-[#5046e4] hover:bg-[#5f55ed] text-white text-xs font-bold transition-all shadow-[0_0_15px_rgba(80,70,228,0.4)] cursor-pointer"
          >
            Khám phá đề thi ngay
          </button>
        </div>
      )}
    </div>
  );
};
