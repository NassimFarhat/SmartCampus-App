'use client';

import { createContext, ReactNode, useCallback, useContext, useState } from 'react';

interface Toast { id: number; text: string; tone: 'ok' | 'danger' }
const ToastContext = createContext<(text: string, tone?: Toast['tone']) => void>(() => undefined);

/** Confirmation courte après une action (« Formation enregistrée. »), lue par les lecteurs d'écran. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: Toast['tone'] = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((all) => [...all, { id, text, tone }]);
    setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), 4000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <p key={t.id} className={`pointer-events-auto rounded-md px-4 py-2 text-sm text-white shadow-lg ${t.tone === 'ok' ? 'bg-ink' : 'bg-danger'}`}>{t.text}</p>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
