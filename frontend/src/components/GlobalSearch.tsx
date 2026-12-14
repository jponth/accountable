import { Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MIN_SEARCH_LENGTH, useSearch } from "../api/search";
import { stageInfo } from "../lib/stages";
import styles from "./GlobalSearch.module.css";

type Result = { key: string; href: string; name: string; meta: string };

const DEBOUNCE_MS = 150;

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/** The top bar's search: finds any active organization, contact or deal. */
export function GlobalSearch() {
  const navigate = useNavigate();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const blurTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const timer = setTimeout(() => setTerm(text.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  // "/" anywhere outside a text field puts the cursor in the box.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTyping(event.target)) return;
      event.preventDefault();
      inputRef.current?.focus();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const search = useSearch(term);
  const ready = term.length >= MIN_SEARCH_LENGTH && text.trim().length >= MIN_SEARCH_LENGTH;
  const data = ready ? search.data : undefined;

  const groups = useMemo(() => {
    if (!data) return [];
    const list: { label: string; results: Result[] }[] = [
      {
        label: "Organizations",
        results: data.organizations.map((o) => ({
          key: `o${o.id}`,
          href: `/organizations/${o.id}`,
          name: o.name,
          meta: o.industry ?? "Organization",
        })),
      },
      {
        label: "Contacts",
        results: data.contacts.map((c) => ({
          key: `c${c.id}`,
          href: `/contacts/${c.id}`,
          name: c.name,
          meta: [c.email, c.organization_name].filter(Boolean).join(", ") || "Contact",
        })),
      },
      {
        label: "Deals",
        results: data.deals.map((d) => ({
          key: `d${d.id}`,
          href: `/deals/${d.id}`,
          name: d.name,
          meta: `${d.organization_name}, ${stageInfo(d.stage).label}`,
        })),
      },
    ];
    return list.filter((g) => g.results.length > 0);
  }, [data]);

  const flat = groups.flatMap((g) => g.results);
  const showDropdown = open && ready && data !== undefined;
  const activeIndex = Math.min(active, Math.max(flat.length - 1, 0));
  const optionId = (index: number) => `${listId}-option-${index}`;

  function choose(result: Result) {
    navigate(result.href);
    setOpen(false);
    setText("");
    setTerm("");
    inputRef.current?.blur();
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      if (showDropdown) setOpen(false);
      else inputRef.current?.blur();
      return;
    }
    if (!flat.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((activeIndex + 1) % flat.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((activeIndex - 1 + flat.length) % flat.length);
    } else if (event.key === "Enter" && showDropdown) {
      event.preventDefault();
      choose(flat[activeIndex]);
    }
  }

  let index = -1;
  return (
    <div className={styles.wrap}>
      <div className={styles.box}>
        <Search size={15} aria-hidden="true" />
        <input
          ref={inputRef}
          className={styles.input}
          type="text"
          role="combobox"
          aria-label="Search everything"
          aria-expanded={showDropdown}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showDropdown && flat.length ? optionId(activeIndex) : undefined}
          placeholder="Search everything"
          value={text}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => {
            clearTimeout(blurTimer.current);
            setOpen(true);
          }}
          onBlur={() => {
            blurTimer.current = setTimeout(() => setOpen(false), 120);
          }}
          onKeyDown={onKeyDown}
        />
        <kbd className={styles.kbd} aria-hidden="true">
          /
        </kbd>
      </div>
      {showDropdown && (
        <div className={styles.dropdown}>
          <div id={listId} role="listbox" aria-label="Search results">
            {groups.map((group) => (
              <div
                key={group.label}
                role="group"
                aria-labelledby={`${listId}-${group.label}`}
                className={styles.group}
              >
                <div
                  id={`${listId}-${group.label}`}
                  className={styles.groupLabel}
                  role="presentation"
                >
                  {group.label}
                </div>
                {group.results.map((result) => {
                  index += 1;
                  const i = index;
                  return (
                    <div
                      key={result.key}
                      id={optionId(i)}
                      role="option"
                      aria-selected={i === activeIndex}
                      className={styles.option}
                      onMouseDown={(e) => e.preventDefault()}
                      tabIndex={-1}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => choose(result)}
                      onKeyDown={(e) => {
                        // Focus normally stays in the input; this covers a screen reader's cursor
                        if (e.key === "Enter") choose(result);
                      }}
                    >
                      <span className={styles.optionName}>{result.name}</span>
                      <span className={styles.optionMeta}>{result.meta}</span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          {flat.length === 0 && <p className={styles.none}>No matches</p>}
        </div>
      )}
    </div>
  );
}
