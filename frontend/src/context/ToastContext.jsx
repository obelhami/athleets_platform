import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(null);

const DEFAULT_DURATIONS = {
  success: 4000,
  info: 4000,
  warning: 5500,
  error: 7000,
  loading: 0,
};

const MAX_VISIBLE_TOASTS = 4;

function ToastIcon({ type }) {
  if (type === 'success') {
    return (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M22 11.08V12a10 10 0 11-5.93-9.14" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M22 4L12 14.01l-3-3" />
      </svg>
    );
  }
  if (type === 'error') {
    return (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <circle cx="12" cy="12" r="10" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 9l-6 6M9 9l6 6" />
      </svg>
    );
  }
  if (type === 'warning') {
    return (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
        />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4M12 17h.01" />
      </svg>
    );
  }
  if (type === 'loading') {
    return (
      <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-6.219-8.56" />
      </svg>
    );
  }
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
      <circle cx="12" cy="12" r="10" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 16v-4M12 8h.01" />
    </svg>
  );
}

const TOAST_STYLES = {
  success: {
    container: 'bg-[#213448] border-emerald-400/35 text-[#EAE0CF]',
    iconWrap: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
    accent: 'bg-emerald-400',
    role: 'status',
  },
  error: {
    container: 'bg-[#213448] border-red-400/40 text-[#EAE0CF]',
    iconWrap: 'bg-red-500/20 text-red-300 border-red-400/30',
    accent: 'bg-red-400',
    role: 'alert',
  },
  warning: {
    container: 'bg-[#213448] border-amber-400/40 text-[#EAE0CF]',
    iconWrap: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
    accent: 'bg-amber-400',
    role: 'alert',
  },
  info: {
    container: 'bg-[#213448] border-[#94B4C1]/40 text-[#EAE0CF]',
    iconWrap: 'bg-[#547792]/35 text-[#94B4C1] border-[#94B4C1]/30',
    accent: 'bg-[#94B4C1]',
    role: 'status',
  },
  loading: {
    container: 'bg-[#213448] border-[#94B4C1]/35 text-[#EAE0CF]',
    iconWrap: 'bg-[#547792]/35 text-[#EAE0CF] border-[#94B4C1]/30',
    accent: 'bg-[#547792]',
    role: 'status',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const timersRef = useRef(new Map());
  const counterRef = useRef(0);
  const confirmResolverRef = useRef(null);

  const clearTimer = useCallback((id) => {
    const existing = timersRef.current.get(id);
    if (existing) {
      clearTimeout(existing);
      timersRef.current.delete(id);
    }
  }, []);

  const dismiss = useCallback(
    (id) => {
      clearTimer(id);
      setToasts((prev) => prev.filter((item) => item.id !== id));
    },
    [clearTimer]
  );

  const clear = useCallback(() => {
    for (const timer of timersRef.current.values()) {
      clearTimeout(timer);
    }
    timersRef.current.clear();
    setToasts([]);
  }, []);

  const scheduleDismiss = useCallback(
    (id, duration) => {
      clearTimer(id);
      if (duration > 0) {
        const timer = setTimeout(() => {
          dismiss(id);
        }, duration);
        timersRef.current.set(id, timer);
      }
    },
    [clearTimer, dismiss]
  );

  const pushToast = useCallback(
    (type, message, options = {}) => {
      const normalizedMessage =
        typeof message === 'string' ? message.trim() : String(message || '').trim();
      if (!normalizedMessage) return null;

      const duration =
        typeof options.duration === 'number'
          ? options.duration
          : DEFAULT_DURATIONS[type] ?? 4000;
      const title = options.title || null;

      let reusedId = null;

      setToasts((prev) => {
        const duplicate = prev.find(
          (item) => item.type === type && item.message === normalizedMessage && item.title === title
        );
        if (duplicate) {
          reusedId = duplicate.id;
          return prev.map((item) =>
            item.id === duplicate.id ? { ...item, updatedAt: Date.now() } : item
          );
        }

        counterRef.current += 1;
        const id = `toast-${Date.now()}-${counterRef.current}`;
        reusedId = id;
        const next = [
          ...prev,
          {
            id,
            type,
            title,
            message: normalizedMessage,
            updatedAt: Date.now(),
          },
        ];

        if (next.length > MAX_VISIBLE_TOASTS) {
          const removed = next.slice(0, next.length - MAX_VISIBLE_TOASTS);
          removed.forEach((r) => clearTimer(r.id));
          return next.slice(-MAX_VISIBLE_TOASTS);
        }
        return next;
      });

      if (reusedId) {
        scheduleDismiss(reusedId, duration);
      }
      return reusedId;
    },
    [clearTimer, scheduleDismiss]
  );

  const updateToast = useCallback(
    (id, { type = 'info', message, title = null, duration } = {}) => {
      if (!id) return;
      const nextDuration =
        typeof duration === 'number' ? duration : DEFAULT_DURATIONS[type] ?? 4000;
      setToasts((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                type,
                title: title ?? item.title,
                message: message ?? item.message,
                updatedAt: Date.now(),
              }
            : item
        )
      );
      scheduleDismiss(id, nextDuration);
    },
    [scheduleDismiss]
  );

  const confirm = useCallback((options = {}) => {
    return new Promise((resolve) => {
      if (confirmResolverRef.current) {
        confirmResolverRef.current(false);
      }
      confirmResolverRef.current = resolve;
      setConfirmState({
        title: options.title || 'Confirm Action',
        message: options.message || 'Are you sure you want to continue?',
        confirmLabel: options.confirmLabel || 'Confirm',
        cancelLabel: options.cancelLabel || 'Cancel',
        tone: options.tone || 'primary',
      });
    });
  }, []);

  const resolveConfirm = useCallback((result) => {
    const resolver = confirmResolverRef.current;
    confirmResolverRef.current = null;
    setConfirmState(null);
    if (resolver) {
      resolver(result);
    }
  }, []);

  useEffect(() => {
    if (!confirmState) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        resolveConfirm(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmState, resolveConfirm]);

  useEffect(() => {
    return () => {
      for (const timer of timersRef.current.values()) {
        clearTimeout(timer);
      }
      timersRef.current.clear();
    };
  }, []);

  const toast = useMemo(
    () => ({
      success: (message, options) => pushToast('success', message, options),
      error: (message, options) => pushToast('error', message, options),
      warning: (message, options) => pushToast('warning', message, options),
      info: (message, options) => pushToast('info', message, options),
      loading: (message, options) => pushToast('loading', message, { duration: 0, ...options }),
      update: updateToast,
      dismiss,
      clear,
    }),
    [pushToast, updateToast, dismiss, clear]
  );

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  return (
    <ToastContext.Provider value={value}>
      {children}

      {/* Global Toast Viewport */}
      <div
        aria-live="polite"
        aria-atomic="false"
        data-testid="toast-viewport"
        className="fixed bottom-4 right-4 z-[70] flex w-[calc(100vw-2rem)] flex-col gap-2.5 sm:w-full sm:max-w-sm pointer-events-none"
      >
        {toasts.map((item) => {
          const style = TOAST_STYLES[item.type] || TOAST_STYLES.info;
          return (
            <div
              key={item.id}
              role={style.role}
              data-toast-type={item.type}
              className={`pointer-events-auto relative overflow-hidden rounded-xl border shadow-2xl backdrop-blur-md transition-all ${style.container}`}
            >
              <div className={`absolute inset-y-0 left-0 w-1 ${style.accent}`} />
              <div className="flex items-start gap-3 px-4 py-3.5 pl-4.5">
                <span
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${style.iconWrap}`}
                >
                  <ToastIcon type={item.type} />
                </span>
                <div className="min-w-0 flex-1">
                  {item.title && (
                    <p className="mb-0.5 text-xs font-extrabold uppercase tracking-wider text-[#94B4C1]">
                      {item.title}
                    </p>
                  )}
                  <p className="break-words text-sm font-medium leading-snug text-[#EAE0CF]">
                    {item.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  aria-label="Dismiss notification"
                  className="shrink-0 cursor-pointer rounded-lg p-1 text-[#94B4C1] transition-colors hover:bg-white/10 hover:text-[#EAE0CF]"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Global In-App Confirmation Modal */}
      {confirmState && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="athleets-confirm-title"
          data-testid="confirm-dialog"
          onClick={() => resolveConfirm(false)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#94B4C1]/30 bg-[#213448] text-[#EAE0CF] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#94B4C1]/15 px-5 py-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                    confirmState.tone === 'danger'
                      ? 'border-red-400/30 bg-red-500/15 text-red-300'
                      : confirmState.tone === 'warning'
                        ? 'border-amber-400/30 bg-amber-500/15 text-amber-300'
                        : 'border-[#94B4C1]/30 bg-[#547792]/30 text-[#EAE0CF]'
                  }`}
                >
                  <ToastIcon type="warning" />
                </span>
                <h3
                  id="athleets-confirm-title"
                  className="truncate text-base font-bold text-[#EAE0CF]"
                >
                  {confirmState.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => resolveConfirm(false)}
                aria-label="Close confirmation dialog"
                className="cursor-pointer rounded-lg p-1.5 text-[#94B4C1] transition-colors hover:bg-white/10 hover:text-[#EAE0CF]"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="px-5 py-4">
              <p className="break-words text-sm leading-relaxed text-[#EAE0CF]/85">
                {confirmState.message}
              </p>
            </div>

            <div className="flex flex-col-reverse gap-2.5 border-t border-[#94B4C1]/15 bg-[#182736]/60 px-5 py-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                data-testid="confirm-dialog-cancel"
                onClick={() => resolveConfirm(false)}
                className="cursor-pointer rounded-xl border border-[#94B4C1]/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-[#EAE0CF] transition-colors hover:bg-white/15"
              >
                {confirmState.cancelLabel}
              </button>
              <button
                type="button"
                data-testid="confirm-dialog-confirm"
                onClick={() => resolveConfirm(true)}
                className={`cursor-pointer rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
                  confirmState.tone === 'danger'
                    ? 'bg-red-600 text-white hover:bg-red-500'
                    : confirmState.tone === 'warning'
                      ? 'bg-amber-500 text-[#182736] hover:bg-amber-400'
                      : 'bg-[#EAE0CF] text-[#213448] hover:bg-white'
                }`}
              >
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
