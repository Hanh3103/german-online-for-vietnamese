import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { ExamDoc, ExamFrontendView, ExamItem } from '@tiengduc/api-contracts';
import { useAuth } from '../auth/AuthProvider';
import { ExamRunner } from '../components/ExamRunner';
import { LessonViewer } from '../components/LessonViewer';
import { ApiError } from '../lib/api';
import { getAdminBundle, listAdminContent, setAdminPublished, deleteAdminContent } from './api';
import { ContentList } from './ContentList';
import { FormEditor } from './FormEditor';
import { ImportPanel } from './ImportPanel';
import { checkPreviewItem } from './previewGrading';
import type {
  AdminBundle,
  AdminCatalogItem,
  AdminExamBundle,
  AdminKind,
  AdminLessonBundle,
  AdminTipBundle,
} from './types';

type PreviewState = { kind: AdminKind; bundle: AdminBundle } | null;

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 403) return 'Tài khoản này không có quyền admin (thiếu claim admin: true).';
    const details = (error.details as { details?: unknown } | undefined)?.details;
    return typeof details === 'string' ? `${error.message}: ${details}` : error.message;
  }
  return error instanceof Error ? error.message : 'Đã xảy ra lỗi không xác định.';
}

function toExamView(exam: ExamDoc): ExamFrontendView {
  return {
    id: exam.id,
    ...(exam.publicId ? { publicId: exam.publicId } : {}),
    kind: 'exam',
    level: exam.level,
    title: exam.title,
    skill: exam.skill,
    provider: exam.provider,
    durationMinutes: exam.timing.durationMinutes,
    navigation: exam.timing.navigation,
    itemCount: exam.stats.itemCount,
    maxScore: exam.grading.maxScore,
    ...(exam.grading.targetScore !== undefined ? { targetScore: exam.grading.targetScore } : {}),
  };
}

function examItems(bundle: AdminExamBundle): ExamItem[] {
  return bundle.content.parts.flatMap((part) => part.items);
}

function lessonItems(bundle: AdminLessonBundle): ExamItem[] {
  return bundle.content.blocks
    .filter((block) => block.type === 'exercise')
    .flatMap((block) => block.items);
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="cosmic-canvas flex min-h-screen items-center justify-center p-4 text-[#f4f0ff]">
      <div className="reflect-panel w-full max-w-md rounded-2xl p-6 text-center text-sm text-[#a8a6b7]">
        {children}
      </div>
    </div>
  );
}

function AdminLogin({
  onSignIn,
  authError,
}: {
  onSignIn: (email: string, password: string) => Promise<void>;
  authError: string | null;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSignIn(email, password);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Đăng nhập thất bại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="cosmic-canvas flex min-h-screen items-center justify-center p-4">
      <form onSubmit={(event) => void submit(event)} className="reflect-panel w-full max-w-sm rounded-2xl p-6">
        <h1 className="font-display text-xl font-black text-[#f4f0ff]">Admin đăng nhập</h1>
        <p className="mt-2 text-xs text-[#a8a6b7]">
          Chỉ tài khoản Firebase có custom claim <code className="text-[#c8bfff]">admin: true</code> mới gọi được
          <code className="text-[#c8bfff]"> /api/admin</code>.
        </p>

        {(error || authError) && (
          <p role="alert" className="mt-4 rounded-lg border border-rose-500/30 bg-rose-950/30 p-2 text-xs text-rose-200">
            {error || authError}
          </p>
        )}

        <label className="mt-4 block text-xs font-bold text-[#a8a6b7]">
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1 w-full rounded-lg border border-[#9382ff]/20 bg-[#10093a] px-3 py-2 text-sm text-[#f4f0ff] outline-none focus:border-[#9382ff]/50"
          />
        </label>
        <label className="mt-3 block text-xs font-bold text-[#a8a6b7]">
          Mật khẩu
          <input
            type="password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1 w-full rounded-lg border border-[#9382ff]/20 bg-[#10093a] px-3 py-2 text-sm text-[#f4f0ff] outline-none focus:border-[#9382ff]/50"
          />
        </label>

        <button
          type="submit"
          disabled={busy}
          className="mt-5 w-full rounded-lg bg-[#5046e4] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
        >
          {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
      </form>
    </div>
  );
}

export function AdminApp() {
  const { user, ready, configured, authError, signInWithEmail, signOut } = useAuth();
  const authDisabled = import.meta.env.VITE_ADMIN_AUTH_DISABLED === 'true';
  const [tab, setTab] = useState<'content' | 'form' | 'import'>('content');
  const [items, setItems] = useState<AdminCatalogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState<PreviewState>(null);
  const [formPreset, setFormPreset] = useState<{ kind: AdminKind; bundle: AdminBundle } | null>(null);
  const [editLoading, setEditLoading] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [exams, lessons, tipps] = await Promise.all([
        listAdminContent('exam'),
        listAdminContent('lesson'),
        listAdminContent('tip'),
      ]);
      setItems([...exams, ...lessons, ...tipps]);
    } catch (reason) {
      setItems([]);
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authDisabled || user) void load();
  }, [user, load]);

  const togglePublished = useCallback(async (kind: AdminKind, contentId: string, isPublished: boolean) => {
    setError('');
    try {
      await setAdminPublished(kind, contentId, isPublished);
      setItems((previous) => previous.map((item) =>
        item.kind === kind && item.id === contentId ? { ...item, isPublished } : item
      ));
      setNotice(isPublished ? 'Đã xuất bản nội dung.' : 'Đã chuyển nội dung về bản nháp.');
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }, []);

  const handleDelete = useCallback(async (kind: AdminKind, contentId: string) => {
    setError('');
    try {
      await deleteAdminContent(kind, contentId);
      setItems((previous) => previous.filter((item) => !(item.kind === kind && item.id === contentId)));
      setNotice('Đã xóa nội dung.');
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }, []);

  const openEdit = useCallback(async (kind: AdminKind, contentId: string) => {
    setError('');
    setEditLoading(contentId);
    try {
      const bundle = await getAdminBundle(kind, contentId);
      setFormPreset({ kind, bundle });
      setTab('form');
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setEditLoading('');
    }
  }, []);

  if (!authDisabled) {
    if (!configured) {
      return <Centered>Thiếu cấu hình Firebase frontend (VITE_FIREBASE_*).</Centered>;
    }
    if (!ready) {
      return <Centered>Đang kiểm tra đăng nhập…</Centered>;
    }
    if (!user) {
      return <AdminLogin onSignIn={signInWithEmail} authError={authError} />;
    }
  }

  if (preview?.kind === 'exam') {
    const bundle = preview.bundle as AdminExamBundle;
    const itemsById = new Map(examItems(bundle).map((item) => [item.id, item]));
    return (
      <ExamRunner
        exam={toExamView(bundle.catalog)}
        content={bundle.content}
        draft={null}
        glossary={{}}
        mode="practice"
        preview
        transcripts={bundle.keys.transcripts ?? {}}
        onCheckAnswer={(itemId, answer) => {
          const item = itemsById.get(itemId);
          return Promise.resolve(item ? checkPreviewItem(item, answer, bundle.keys) : { correct: false });
        }}
        onExit={() => setPreview(null)}
        onCompleted={() => setPreview(null)}
        onShowToast={setNotice}
      />
    );
  }

  if (preview?.kind === 'lesson' || preview?.kind === 'tip') {
    const bundle = preview.bundle as AdminLessonBundle | AdminTipBundle;
    const itemsById = new Map(lessonItems(bundle as AdminLessonBundle).map((item) => [item.id, item]));
    return (
      <LessonViewer
        lesson={{ ...(bundle.catalog as AdminLessonBundle['catalog']), user: null }}
        blocks={bundle.content.blocks}
        glossary={{}}
        preview
        transcripts={bundle.keys.transcripts ?? {}}
        onCheckAnswer={(itemId, answer) => {
          const item = itemsById.get(itemId);
          return Promise.resolve(item ? checkPreviewItem(item, answer, bundle.keys) : { correct: false });
        }}
        onClose={() => setPreview(null)}
        onSaveVocab={() => {}}
        onShowToast={setNotice}
      />
    );
  }

  return (
    <div className="cosmic-canvas min-h-screen text-[#f4f0ff]">
      <header className="border-b border-[#9382ff]/15 bg-[#060317]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="font-display text-sm font-black">tiengduc.online · Admin</p>
            <p className="text-[11px] text-[#918ea0]">
              {authDisabled ? 'Xác thực đã tắt (chỉ dùng khi phát triển)' : user?.email}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-[#9382ff]/20 p-1">
              {(['content', 'form', 'import'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTab(value)}
                  className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                    tab === value ? 'bg-[#5046e4] text-white' : 'text-[#a8a6b7] hover:text-[#f4f0ff]'
                  }`}
                >
                  {value === 'content' ? 'Nội dung' : value === 'form' ? 'Nhập bằng form' : 'Import JSON'}
                </button>
              ))}
            </div>
            {!authDisabled && (
              <button
                type="button"
                onClick={() => void signOut()}
                className="rounded-lg border border-[#9382ff]/25 px-3 py-2 text-xs font-bold text-[#c8bfff]"
              >
                Đăng xuất
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 p-4 sm:p-8">
        {authDisabled && (
          <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-950/30 p-3 text-sm text-amber-200">
            Đang tắt xác thực admin (<code>VITE_ADMIN_AUTH_DISABLED=true</code>) — chỉ dùng khi phát triển.
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-3 text-sm text-rose-200">
            {error}
          </p>
        )}
        {notice && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-3 text-sm text-emerald-200">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')} className="text-xs font-bold">
              Đóng
            </button>
          </div>
        )}

        {editLoading && (
          <p role="status" className="text-xs text-[#918ea0]">
            Đang tải bundle {editLoading}…
          </p>
        )}

        {tab === 'content' && (
          <ContentList
            items={items}
            loading={loading}
            onToggle={(kind, contentId, isPublished) => void togglePublished(kind, contentId, isPublished)}
            onEdit={(kind, contentId) => void openEdit(kind, contentId)}
            onDelete={(kind, contentId) => void handleDelete(kind, contentId)}
            onRefresh={() => void load()}
          />
        )}
        {tab === 'form' && (
          <FormEditor
            items={items}
            preset={formPreset}
            onPreview={(kind, bundle) => setPreview({ kind, bundle })}
            onSaved={() => {
              void load();
              setTab('content');
              setFormPreset(null);
            }}
            onCancel={() => {
              setTab('content');
              setFormPreset(null);
            }}
            onNotice={setNotice}
          />
        )}
        {tab === 'import' && (
          <ImportPanel
            items={items}
            onPreview={(kind, bundle) => setPreview({ kind, bundle })}
            onSaved={load}
            onNotice={setNotice}
          />
        )}
      </main>
    </div>
  );
}
