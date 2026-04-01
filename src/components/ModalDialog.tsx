import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface ModalDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  titleId: string;
  children: ReactNode;
  closeLabel?: string;
  maxWidthClassName?: string;
}

export function ModalDialog({
  isOpen,
  onClose,
  title,
  titleId,
  children,
  closeLabel = 'Close dialog',
  maxWidthClassName = 'max-w-[min(100vw-2rem,36rem)]',
}: ModalDialogProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-slate-950/65 backdrop-blur-sm"
        aria-label={closeLabel}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative z-10 flex max-h-[calc(100vh-2rem)] w-full flex-col overflow-hidden rounded-[32px] border border-slate-200 bg-white p-6 shadow-[0_36px_110px_rgba(15,23,42,0.42)] lg:p-8 ${maxWidthClassName}`}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-2xl font-semibold text-slate-950 lg:text-3xl">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-emerald-950/10 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-emerald-50"
          >
            Close
          </button>
        </div>

        <div className="mt-6 overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
