import React, { useEffect, useRef } from 'react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  titleId: string;
  children: React.ReactNode;
  maxWidthClass?: string;
  closeOnBackdropClick?: boolean;
}

/**
 * Accessible modal dialog built on the native <dialog> element.
 * Provides top-layer rendering, inert background, Esc dismissal,
 * focus restoration, and Safari-compatible light-dismiss fallback.
 */
export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  titleId,
  children,
  maxWidthClass = 'sm:max-w-lg',
  closeOnBackdropClick = true,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>, dialog: HTMLDialogElement) => {
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDialogElement>) => {
    if (!closeOnBackdropClick || !dialogRef.current) return;
    pressedOutsideRef.current = isOutsideDialog(e, dialogRef.current);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDialogElement>) => {
    if (!closeOnBackdropClick || !dialogRef.current) return;
    if (pressedOutsideRef.current && isOutsideDialog(e, dialogRef.current)) {
      onClose();
    }
    pressedOutsideRef.current = false;
  };

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      // Progressive enhancement for modern browsers supporting closedby
      {...(closeOnBackdropClick ? { closedby: 'any' } : {})}
      onClose={(e) => {
        e.preventDefault();
        onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      className={`wp-dialog w-full max-w-full sm:w-[calc(100%-2rem)] ${maxWidthClass} max-h-[90dvh] sm:max-h-[85vh] m-0 mt-auto sm:m-auto`}
    >
      <div className="bg-white w-full rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-fadeIn flex flex-col max-h-[90dvh] sm:max-h-[85vh] text-left">
        {children}
      </div>
    </dialog>
  );
};
