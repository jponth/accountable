import { useCombobox } from "downshift";
import { ChevronDown } from "lucide-react";
import fieldStyles from "./fields/Fields.module.css";
import styles from "./DeliveryStagePicker.module.css";

type Item = { name: string; isNew: boolean };

type Props = {
  id: string;
  label: string;
  required?: boolean;
  value: string;
  error?: string;
  stages: string[];
  onChange: (value: string) => void;
};

const fold = (name: string) => name.trim().toLowerCase();

/** The names that contain what's typed, then "Add '<name>'" when it matches none of them
 * exactly. Matching ignores case and spaces at either end, as the server does (decision 24). */
export function stageOptions(stages: string[], typed: string): Item[] {
  const query = fold(typed);
  const found: Item[] = stages
    .filter((name) => fold(name).includes(query))
    .map((name) => ({ name, isNew: false }));
  if (query && !stages.some((name) => fold(name) === query))
    found.push({ name: typed.trim(), isNew: true });
  return found;
}

/** DLV-10: pick a delivery stage from the list or type a new one. A combobox, so it works by
 * keyboard and is announced like one (NFR-03). The field's value is the text in the box. */
export function DeliveryStagePicker({
  id,
  label,
  required,
  value,
  error,
  stages,
  onChange,
}: Props) {
  const items = stageOptions(stages, value);
  const errorId = `${id}-error`;
  const box = useCombobox<Item>({
    items,
    inputId: id,
    inputValue: value,
    itemToString: (item) => item?.name ?? "",
    onInputValueChange: ({ inputValue }) => onChange(inputValue),
    stateReducer: (state, { type, changes }) => {
      // Esc on a closed list would empty the box; keep what was typed
      if (type === useCombobox.stateChangeTypes.InputKeyDownEscape && !state.isOpen)
        return { ...changes, inputValue: state.inputValue, selectedItem: state.selectedItem };
      return changes;
    },
  });

  return (
    <div className={fieldStyles.field}>
      <label className={fieldStyles.label} {...box.getLabelProps()}>
        {label}
        {required && (
          <span className={fieldStyles.required} aria-hidden="true">
            *
          </span>
        )}
      </label>
      <div className={styles.wrap}>
        <input
          className={`input ${styles.input}`}
          {...box.getInputProps({
            name: "stage",
            "aria-required": required || undefined,
            "aria-invalid": error ? true : undefined,
            "aria-describedby": error ? errorId : undefined,
          })}
        />
        <button
          type="button"
          className={`icon-btn ${styles.toggle}`}
          aria-label="Show stages"
          {...box.getToggleButtonProps()}
        >
          <ChevronDown size={14} aria-hidden="true" />
        </button>
      </div>
      <ul className={styles.menu} {...box.getMenuProps()}>
        {box.isOpen &&
          items.map((item, index) => (
            <li
              key={`${item.isNew ? "new" : "known"}-${item.name}`}
              className={[
                styles.item,
                box.highlightedIndex === index && styles.highlighted,
                item.isNew && styles.add,
              ]
                .filter(Boolean)
                .join(" ")}
              {...box.getItemProps({ item, index })}
            >
              {item.isNew ? `Add '${item.name}'` : item.name}
            </li>
          ))}
      </ul>
      {error && (
        <span className={fieldStyles.error} id={errorId}>
          {error}
        </span>
      )}
    </div>
  );
}
