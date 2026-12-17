import * as RadixCheckbox from "@radix-ui/react-checkbox";
import { Check } from "lucide-react";
import styles from "./Fields.module.css";

export type Option = { value: string; label: string };
export type OptionGroup = { label: string; options: Option[] };

export type FieldType =
  | "text"
  | "email"
  | "url"
  | "textarea"
  | "select"
  | "number"
  | "date"
  | "datetime"
  | "checkbox"
  | "record";

export type FieldDef = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: Option[];
  /** For record pickers: options in groups, such as "At this organization" first. */
  groups?: OptionGroup[];
  placeholder?: string;
  min?: number;
  max?: number;
  hint?: string;
  full?: boolean;
};

export type FieldValue = string | boolean;

export type FieldProps = {
  field: FieldDef;
  id: string;
  value: FieldValue;
  error?: string;
  onChange: (value: FieldValue) => void;
};

type Props = FieldProps;

function Frame({
  field,
  id,
  error,
  children,
}: Omit<Props, "value" | "onChange"> & { children: React.ReactNode }) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {field.label}
        {field.required && (
          <span className={styles.required} aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {field.hint && !error && <span className={styles.hint}>{field.hint}</span>}
      {error && (
        <span className={styles.error} id={`${id}-error`}>
          {error}
        </span>
      )}
    </div>
  );
}

function common(props: Props) {
  return {
    id: props.id,
    name: props.field.name,
    "aria-required": props.field.required || undefined,
    "aria-invalid": props.error ? true : undefined,
    "aria-describedby": props.error ? `${props.id}-error` : undefined,
  } as const;
}

export function TextField(props: Props) {
  const type = props.field.type === "datetime" ? "datetime-local" : props.field.type;
  return (
    <Frame {...props}>
      <input
        {...common(props)}
        className="input"
        type={type}
        placeholder={props.field.placeholder}
        value={String(props.value)}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </Frame>
  );
}

export function NumberField(props: Props) {
  return (
    <Frame {...props}>
      <input
        {...common(props)}
        className="input num"
        type="number"
        inputMode="numeric"
        step={1}
        min={props.field.min}
        max={props.field.max}
        placeholder={props.field.placeholder}
        value={String(props.value)}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </Frame>
  );
}

export function TextAreaField(props: Props) {
  return (
    <Frame {...props}>
      <textarea
        {...common(props)}
        className={`input ${styles.textarea}`}
        placeholder={props.field.placeholder}
        value={String(props.value)}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </Frame>
  );
}

export function SelectField(props: Props) {
  const { field } = props;
  return (
    <Frame {...props}>
      <select
        {...common(props)}
        className="input"
        value={String(props.value)}
        onChange={(e) => props.onChange(e.target.value)}
      >
        {!field.required && <option value="">{field.placeholder ?? "None"}</option>}
        {field.required && field.placeholder && (
          <option value="" disabled>
            {field.placeholder}
          </option>
        )}
        {field.options?.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        {field.groups?.map((g) =>
          g.options.length ? (
            <optgroup key={g.label} label={g.label}>
              {g.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </optgroup>
          ) : null,
        )}
      </select>
    </Frame>
  );
}

/** A picker for a linked record: a select, with groups when some records come first. */
export const RecordPicker = SelectField;

export function CheckboxField(props: Props) {
  return (
    <div className={styles.field}>
      <label className={styles.checkboxRow} htmlFor={props.id}>
        <RadixCheckbox.Root
          id={props.id}
          className={styles.checkbox}
          checked={props.value === true}
          onCheckedChange={(checked) => props.onChange(checked === true)}
        >
          <RadixCheckbox.Indicator>
            <Check size={12} strokeWidth={3} aria-hidden="true" />
          </RadixCheckbox.Indicator>
        </RadixCheckbox.Root>
        {props.field.label}
      </label>
    </div>
  );
}

export function Field(props: Props) {
  switch (props.field.type) {
    case "textarea":
      return <TextAreaField {...props} />;
    case "select":
      return <SelectField {...props} />;
    case "record":
      return <RecordPicker {...props} />;
    case "number":
      return <NumberField {...props} />;
    case "checkbox":
      return <CheckboxField {...props} />;
    default:
      return <TextField {...props} />;
  }
}
