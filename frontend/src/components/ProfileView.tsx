import React, { useState, type FormEvent } from 'react';
import { CheckCircle, Flame } from 'lucide-react';
import type { User } from 'firebase/auth';

interface ProfileViewProps {
  streakCount: number;
  totalCompletedTests: number;
  hasAccountData: boolean;
  user: User | null;
  authReady: boolean;
  firebaseConfigured: boolean;
  authError: string | null;
  onSignIn: (email: string, password: string) => Promise<void>;
  onCreateAccount: (email: string, password: string) => Promise<void>;
  onSignInWithGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  streakCount,
  totalCompletedTests,
  hasAccountData,
  user,
  authReady,
  firebaseConfigured,
  authError,
  onSignIn,
  onCreateAccount,
  onSignInWithGoogle,
  onSignOut,
}) => (
  <ProfileContent
    streakCount={streakCount}
    totalCompletedTests={totalCompletedTests}
    hasAccountData={hasAccountData}
    user={user}
    authReady={authReady}
    firebaseConfigured={firebaseConfigured}
    authError={authError}
    onSignIn={onSignIn}
    onCreateAccount={onCreateAccount}
    onSignInWithGoogle={onSignInWithGoogle}
    onSignOut={onSignOut}
  />
);

function ProfileContent({
  streakCount,
  totalCompletedTests,
  hasAccountData,
  user,
  authReady,
  firebaseConfigured,
  authError,
  onSignIn,
  onCreateAccount,
  onSignInWithGoogle,
  onSignOut,
}: ProfileViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const submitCredentials = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      if (creatingAccount) await onCreateAccount(email.trim(), password);
      else await onSignIn(email.trim(), password);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Không thể xác thực tài khoản.');
    } finally {
      setSubmitting(false);
    }
  };

  const runAuthAction = async (action: () => Promise<void>) => {
    setSubmitting(true);
    setFormError(null);
    try {
      await action();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Không thể xác thực tài khoản.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-black text-[#f4f0ff] sm:text-3xl">
          Hồ sơ học tập
        </h2>
        <p className="mt-1 text-xs text-[#a8a6b7]">
          {user
            ? 'Thống kê học tập do backend cung cấp.'
            : 'Đăng nhập để đồng bộ tiến độ học tập giữa các thiết bị.'}
        </p>
      </div>

      <section className="reflect-panel space-y-4 rounded-2xl border border-[#9382ff]/20 p-6">
        {!authReady ? (
          <p className="text-sm text-[#a8a6b7]">Đang kiểm tra phiên đăng nhập…</p>
        ) : user ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[#f4f0ff]">
                {user.displayName || user.email || 'Đã đăng nhập'}
              </p>
              {user.displayName && user.email && (
                <p className="mt-1 text-xs text-[#a8a6b7]">{user.email}</p>
              )}
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void runAuthAction(onSignOut)}
              className="rounded-lg border border-[#9382ff]/30 px-4 py-2 text-sm font-bold text-[#f4f0ff] hover:bg-[#10093a] disabled:opacity-50"
            >
              Đăng xuất
            </button>
          </div>
        ) : firebaseConfigured ? (
          <>
            <div>
              <h3 className="text-lg font-bold text-[#f4f0ff]">
                {creatingAccount ? 'Tạo tài khoản' : 'Đăng nhập'}
              </h3>
              <p className="mt-1 text-xs text-[#a8a6b7]">
                Bạn vẫn có thể tiếp tục học với tư cách khách.
              </p>
            </div>
            <form className="space-y-3" onSubmit={(event) => void submitCredentials(event)}>
              <label className="block space-y-1 text-xs text-[#a8a6b7]">
                Email
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="w-full rounded-lg border border-[#9382ff]/25 bg-[#060317] px-3 py-2 text-sm text-[#f4f0ff]"
                />
              </label>
              <label className="block space-y-1 text-xs text-[#a8a6b7]">
                Mật khẩu
                <input
                  type="password"
                  autoComplete={creatingAccount ? 'new-password' : 'current-password'}
                  minLength={creatingAccount ? 6 : undefined}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full rounded-lg border border-[#9382ff]/25 bg-[#060317] px-3 py-2 text-sm text-[#f4f0ff]"
                />
              </label>
              {(formError || authError) && (
                <p role="alert" className="text-sm text-red-300">{formError || authError}</p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#5046e4] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {submitting ? 'Đang xử lý…' : creatingAccount ? 'Tạo tài khoản bằng email' : 'Đăng nhập bằng email'}
              </button>
            </form>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void runAuthAction(onSignInWithGoogle)}
              className="w-full rounded-lg border border-[#9382ff]/30 px-4 py-2.5 text-sm font-bold text-[#f4f0ff] hover:bg-[#10093a] disabled:opacity-50"
            >
              Tiếp tục với Google
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setCreatingAccount((value) => !value);
                setFormError(null);
              }}
              className="text-xs font-semibold text-[#c8bfff] underline underline-offset-4"
            >
              {creatingAccount ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Đăng ký'}
            </button>
          </>
        ) : (
          <div className="space-y-2 text-sm text-[#a8a6b7]">
            <p>Đăng nhập chưa được cấu hình. Hãy thêm Firebase Web config vào <code>frontend/.env.local</code>.</p>
            {authError && <p role="alert" className="text-xs text-red-300">{authError}</p>}
            <p>Bạn vẫn có thể tiếp tục học với tư cách khách.</p>
          </div>
        )}
      </section>

      {hasAccountData ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="reflect-panel rounded-2xl border border-[#9382ff]/20 p-6">
            <span className="font-mono text-xs text-[#918ea0]">Chuỗi học</span>
            <span className="mt-2 flex items-center gap-2 text-xl font-black text-[#f59e0b]">
              <Flame className="h-5 w-5 fill-current" />
              {streakCount} ngày
            </span>
          </div>
          <div className="reflect-panel rounded-2xl border border-[#9382ff]/20 p-6">
            <span className="font-mono text-xs text-[#918ea0]">Đề đã luyện</span>
            <span className="mt-2 flex items-center gap-2 text-xl font-black text-[#f4f0ff]">
              <CheckCircle className="h-5 w-5 text-[#9382ff]" />
              {totalCompletedTests} đề
            </span>
          </div>
        </div>
      ) : (
        <div className="reflect-panel rounded-2xl border border-[#9382ff]/20 p-6 text-sm text-[#a8a6b7]">
          {user ? 'Đang tải dữ liệu tài khoản…' : 'Chưa có dữ liệu tài khoản để hiển thị.'}
        </div>
      )}
    </div>
  );
}
