import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";
import styles from "./Dialog.module.css";
import { useReturnFocus } from "./useReturnFocus";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  onConfirm: () => Promise<unknown> | void;
};

/** Asks before something happens, and says what else will happen. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  message,
  confirmLabel = "Deactivate",
  onConfirm,
}: Props) {
  const [busy, setBusy] = useState(false);
  const returnFocus = useReturnFocus(open);

  async function confirm() {
    setBusy(true);
    try {
      await onConfirm();
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          onCloseAutoFocus={returnFocus}
          className={`${styles.content} ${styles.small}`}
          role="alertdialog"
        >
          <div className={styles.head}>
            <Dialog.Title className={styles.title}>{title}</Dialog.Title>
          </div>
          <Dialog.Description asChild>
            <div className={styles.message}>{message}</div>
          </Dialog.Description>
          <div className={styles.footer}>
            <Dialog.Close className="btn" type="button">
              Cancel
            </Dialog.Close>
            <button type="button" className="btn btn-danger" onClick={confirm} disabled={busy}>
              {busy ? "Working" : confirmLabel}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
