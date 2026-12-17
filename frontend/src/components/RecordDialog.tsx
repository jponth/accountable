import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { ApiError } from "../api/client";
import styles from "./Dialog.module.css";
import { useReturnFocus } from "./useReturnFocus";
import { Field, type FieldDef, type FieldProps, type FieldValue } from "./fields";

export type Values = Record<string, FieldValue>;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  fields: FieldDef[] | ((values: Values) => FieldDef[]);
  initialValues: Values;
  /** Adjust values as they change, such as filling in a stage's probability. */
  onValuesChange?: (next: Values, previous: Values) => Values;
  onSubmit: (values: Values) => Promise<unknown>;
  submitLabel?: string;
  /** Short confirmation shown after saving, such as "Deal saved". */
  successMessage?: string;
  /** Draw a field with its own control, such as a combobox. Return undefined for the usual. */
  renderField?: (props: FieldProps) => React.ReactNode | undefined;
};

export function RecordDialog(props: Props) {
  const returnFocus = useReturnFocus(props.open);
  return (
    <Dialog.Root open={props.open} onOpenChange={props.onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          onCloseAutoFocus={returnFocus}
          onEscapeKeyDown={(event) => {
            // Esc closes an open list inside the dialog first, then the dialog (FORM-02)
            if ((event.target as HTMLElement | null)?.getAttribute("aria-expanded") === "true")
              event.preventDefault();
          }}
          onOpenAutoFocus={(event) => {
            // Start in the first field, not on the Close button.
            const first = (event.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>(
              "form input, form select, form textarea",
            );
            if (first) {
              event.preventDefault();
              first.focus();
            }
          }}
          className={styles.content}
          aria-describedby={undefined}
        >
          {props.open && <RecordForm {...props} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(fields: FieldDef[], values: Values): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of fields) {
    const error = fieldError(field, values[field.name]);
    if (error) errors[field.name] = error;
  }
  return errors;
}

function fieldError(field: FieldDef, value: FieldValue | undefined): string | undefined {
  const text = typeof value === "string" ? value.trim() : value;
  if (text === "" || text === undefined) {
    return field.required ? `${field.label} is required` : undefined;
  }
  if (field.type === "number") return numberError(field, Number(text));
  if (field.type === "email" && typeof text === "string" && !EMAIL_PATTERN.test(text)) {
    return "Enter a valid email address";
  }
  return undefined;
}

function numberError(field: FieldDef, n: number): string | undefined {
  if (!Number.isInteger(n)) return "Enter a whole number";
  if (field.min !== undefined && n < field.min)
    return `Must be ${field.min.toLocaleString("en-US")} or more`;
  if (field.max !== undefined && n > field.max)
    return `Must be ${field.max.toLocaleString("en-US")} or less`;
  return undefined;
}

function RecordForm({
  onOpenChange,
  title,
  fields,
  initialValues,
  onValuesChange,
  onSubmit,
  submitLabel = "Save",
  successMessage,
  renderField,
}: Props) {
  const formId = useId();
  const [values, setValues] = useState<Values>(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fieldList = typeof fields === "function" ? fields(values) : fields;

  function change(name: string, value: FieldValue) {
    setValues((previous) => {
      const next = { ...previous, [name]: value };
      return onValuesChange ? onValuesChange(next, previous) : next;
    });
    setErrors((e) => (e[name] ? { ...e, [name]: "" } : e));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const found = validate(fieldList, values);
    setErrors(found);
    setFormError(null);
    if (Object.values(found).some(Boolean)) {
      const first = fieldList.find((f) => found[f.name]);
      if (first) document.getElementById(`${formId}-${first.name}`)?.focus();
      return;
    }
    setSaving(true);
    try {
      await onSubmit(values);
      if (successMessage) toast.success(successMessage);
      onOpenChange(false);
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length) {
        const known = fieldList.map((f) => f.name);
        const mine = Object.fromEntries(
          Object.entries(error.fieldErrors).filter(([k]) => known.includes(k)),
        );
        setErrors(mine);
        const other = Object.entries(error.fieldErrors).filter(([k]) => !known.includes(k));
        setFormError(other.length ? other.map(([, v]) => v).join(". ") : null);
      } else {
        setFormError(error instanceof Error ? error.message : "Couldn't save. Try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className={styles.head}>
        <Dialog.Title className={styles.title}>{title}</Dialog.Title>
        <Dialog.Close className="icon-btn" aria-label="Close">
          <X size={16} aria-hidden="true" />
        </Dialog.Close>
      </div>
      <form className={styles.form} onSubmit={submit} noValidate>
        {formError && (
          <p className={styles.formError} role="alert">
            {formError}
          </p>
        )}
        {fieldList.map((field) => {
          const fieldProps: FieldProps = {
            field,
            id: `${formId}-${field.name}`,
            value: values[field.name] ?? "",
            error: errors[field.name] || undefined,
            onChange: (v) => change(field.name, v),
          };
          return (
            <div
              key={field.name}
              className={field.full || field.type === "textarea" ? styles.full : undefined}
            >
              {renderField?.(fieldProps) ?? <Field {...fieldProps} />}
            </div>
          );
        })}
        <div className={styles.footer}>
          <Dialog.Close className="btn" type="button">
            Cancel
          </Dialog.Close>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? "Saving" : submitLabel}
          </button>
        </div>
      </form>
    </>
  );
}

/** Form value helpers. */
export const text = (v: FieldValue | undefined): string | null => {
  const s = typeof v === "string" ? v.trim() : "";
  return s === "" ? null : s;
};
export const int = (v: FieldValue | undefined): number | null => {
  const s = text(v);
  return s === null ? null : Number(s);
};
export const str = (v: string | number | null | undefined): string =>
  v === null || v === undefined ? "" : String(v);
