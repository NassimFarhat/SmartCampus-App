'use client';

import { ReactNode, useEffect, useRef } from 'react';

/** Fenêtre modale native (<dialog>) : piège le focus, se ferme avec Échap. */
export function Modal({ open, title, onClose, children, wide }: {
  open: boolean; title: string; onClose: () => void; children: ReactNode; wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} onCancel={onClose}
      className={`m-auto w-[calc(100%-2rem)] ${wide ? 'max-w-3xl' : 'max-w-lg'} rounded-lg border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-ink/40`}>
      {open && (
        <div className="flex max-h-[85dvh] flex-col">
          <header className="flex items-center justify-between border-b border-line px-5 py-3">
            <h2 className="text-lg">{title}</h2>
            <button type="button" onClick={onClose} className="rounded-md px-2 py-1 text-muted hover:bg-paper" aria-label="Fermer">✕</button>
          </header>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
        </div>
      )}
    </dialog>
  );
}
