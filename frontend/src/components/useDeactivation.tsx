import { useState } from "react";
import { toast } from "sonner";
import { ApiError } from "../api/client";
import { ConfirmDialog } from "./ConfirmDialog";

type Target = { id: number; name: string };

type Options<T extends Target> = {
  /** "contact", "deal", "organization" or "activity". */
  kind: string;
  /** What else will happen, shown in the confirmation. */
  describe: (target: T) => Promise<React.ReactNode> | React.ReactNode;
  setActive: (vars: { id: number; active: boolean }) => Promise<unknown>;
  onDeactivated?: (target: T) => void;
};

/** Deactivating asks first and says what will happen. Reactivating happens at once. */
export function useDeactivation<T extends Target>({
  kind,
  describe,
  setActive,
  onDeactivated,
}: Options<T>) {
  const [target, setTarget] = useState<T | null>(null);
  const [message, setMessage] = useState<React.ReactNode>(null);

  async function request(row: T) {
    try {
      setMessage(await describe(row));
      setTarget(row);
    } catch {
      toast.error(`Couldn't check what else would change. Try again.`);
    }
  }

  async function reactivate(row: T) {
    try {
      await setActive({ id: row.id, active: true });
      toast.success(`${row.name} reactivated`);
    } catch (error) {
      // A rule that refuses it, such as RULE-24, says why
      const reason = error instanceof ApiError ? Object.values(error.fieldErrors)[0] : undefined;
      toast.error(reason ?? `Couldn't reactivate ${row.name}. Try again.`);
    }
  }

  const dialog = (
    <ConfirmDialog
      open={target !== null}
      onOpenChange={(open) => !open && setTarget(null)}
      title={`Deactivate this ${kind}?`}
      message={
        <>
          <p>
            <strong>{target?.name}</strong> will be hidden from tables, the pipeline and the
            dashboard. Nothing is deleted, and you can reactivate it from "Show inactive".
          </p>
          {message && <p>{message}</p>}
        </>
      }
      onConfirm={async () => {
        if (!target) return;
        try {
          await setActive({ id: target.id, active: false });
          toast.success(`${target.name} is now inactive`);
          onDeactivated?.(target);
        } catch {
          toast.error(`Couldn't deactivate ${target.name}. Try again.`);
        }
      }}
    />
  );

  return { request, reactivate, dialog };
}
