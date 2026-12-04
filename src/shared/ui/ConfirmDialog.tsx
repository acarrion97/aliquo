"use client";

import { Dialog } from "@/shared/ui/Dialog";
import { Button } from "@/shared/ui/Button";

type Props = {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Para acciones destructivas. */
  danger?: boolean;
  loading?: boolean;
};

/**
 * Confirmacion de operaciones sensibles. Nunca simular exito:
 * el estado de carga se mantiene hasta confirmar el backend.
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  danger = false,
  loading = false,
}: Props) {
  return (
    <Dialog
      open={open}
      onClose={loading ? () => undefined : onClose}
      title={title}
      dismissible={!loading}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-label text-slate-brand">{message}</p>
    </Dialog>
  );
}
