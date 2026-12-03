import React from 'react';

export interface ToastMessage {
  id: string;
  title: string;
  subtext?: string;
  actionText?: string;
  onAction?: () => void;
}

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const Toast: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-20 right-6 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="bg-[#060317] text-[#a8a6b7] text-xs font-medium px-4 py-3 rounded-2xl shadow-2xl flex items-center justify-between gap-3 pointer-events-auto border border-[#9382ff]/25 max-w-sm animate-toast"
          style={{
            boxShadow:
              'inset 0 0 20px rgba(255,255,255,0.03), 0 16px 40px rgba(0,0,0,0.8)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <span className="w-6 h-6 rounded-full bg-[#5046e4]/20 text-[#9382ff] border border-[#9382ff]/30 flex items-center justify-center shrink-0 font-bold text-xs">
              ✓
            </span>
            <div className="leading-tight">
              <p className="font-bold text-[#f4f0ff] text-xs">{toast.title}</p>
              {toast.subtext && (
                <p className="text-[11px] text-[#918ea0] mt-0.5">{toast.subtext}</p>
              )}
            </div>
          </div>

          {toast.actionText && (
            <button
              onClick={() => {
                if (toast.onAction) toast.onAction();
                onDismiss(toast.id);
              }}
              className="px-2.5 py-1 text-[11px] font-bold text-[#9382ff] bg-[#10093a] hover:bg-[#190e57] rounded-lg border border-[#9382ff]/30 transition-colors whitespace-nowrap cursor-pointer"
              type="button"
            >
              {toast.actionText}
            </button>
          )}
        </div>
      ))}
    </div>
  );
};
