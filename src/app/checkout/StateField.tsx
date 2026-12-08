"use client";

import { useId, useState } from "react";
import { findState, stateByCode, suggestStates } from "@/lib/shipping-states";

/**
 * The checkout's State field: type a few letters, pick from the suggestions,
 * and a tick confirms we ship there. Every state and DC is accepted (see
 * lib/shipping-states.ts); the tick is there so a shopper knows the address is
 * settled without having to wonder.
 *
 * `value` is the two-letter code stored on the order ("" until a state is
 * recognised). What the shopper types is kept separately while they type, so
 * a half-typed "New" is never mistaken for a state.
 */
export default function StateField({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (code: string) => void;
}) {
  const listId = useId();
  /* null = not typing: the box shows the chosen state's full name, so a saved
     address ("KY") reads as "Kentucky". */
  const [draft, setDraft] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const chosen = stateByCode(value);
  const text = draft ?? chosen?.name ?? "";
  const suggestions = open ? suggestStates(text, text.trim() ? 8 : 60) : [];
  const notFound = draft !== null && draft.trim() !== "" && !open && !chosen;

  const choose = (code: string) => {
    onChange(code);
    setDraft(null);
    setOpen(false);
  };

  const onType = (next: string) => {
    setDraft(next);
    setOpen(true);
    setActive(0);
    /* A full name counts as soon as it is typed. A two-letter code only when
       it arrives in capitals — what browser autofill sends — so someone typing
       "Mi" on the way to "Minnesota" never sees a tick for Michigan. */
    const typed = next.trim();
    const byName = findState(typed);
    const isCode = typed.length === 2 && typed === typed.toUpperCase();
    const match = byName && (typed.length > 2 || isCode) ? byName : undefined;
    onChange(match ? match.code : "");
  };

  const onBlur = () => {
    setOpen(false);
    if (draft === null) return;
    const match = findState(draft);
    if (match) choose(match.code);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      const n = suggestions.length;
      if (n === 0) return;
      setActive((i) => (e.key === "ArrowDown" ? (i + 1) % n : (i - 1 + n) % n));
    } else if (e.key === "Enter") {
      // Picking a state must never submit the checkout form.
      if (open && suggestions[active]) {
        e.preventDefault();
        choose(suggestions[active].code);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const optionId = (code: string) => `${listId}-${code}`;

  return (
    <div>
      {/* The list hangs from the box itself, above the status line. */}
      <div className="relative">
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open && suggestions.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && suggestions[active]
              ? optionId(suggestions[active].code)
              : undefined
          }
          aria-describedby={`${id}-status`}
          autoComplete="address-level1"
          placeholder="Start typing your state"
          value={text}
          onChange={(e) => onType(e.target.value)}
          onFocus={(e) => {
            setOpen(true);
            /* On a phone the list opens below the box, where the keyboard is.
             Bring the box up under the header first so the suggestions show. */
            const input = e.currentTarget;
            if (window.matchMedia("(max-width: 639px)").matches) {
              window.setTimeout(
                () =>
                  input.scrollIntoView({ block: "start", behavior: "smooth" }),
                250,
              );
            }
          }}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
          className={`scroll-mt-40 w-full bg-white border px-3 py-3 pr-10 text-bourbon-deep text-base focus:outline-none transition-colors ${
            chosen
              ? "border-emerald-600/60 focus:border-emerald-600"
              : notFound
                ? "border-red-500/60 focus:border-red-500"
                : "border-bourbon-deep/15 focus:border-bourbon-gold"
          }`}
        />
        {chosen && (
          <span
            aria-hidden
            className="pointer-events-none absolute right-3 top-3.5 grid size-5 place-items-center rounded-full bg-emerald-600 text-white"
          >
            <Tick className="size-3" />
          </span>
        )}

        {open && suggestions.length > 0 && (
          <ul
            id={listId}
            role="listbox"
            aria-label="States"
            className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto border border-bourbon-deep/15 bg-white shadow-lg"
          >
            {suggestions.map((s, i) => (
              <li
                key={s.code}
                id={optionId(s.code)}
                role="option"
                aria-selected={i === active}
                /* mousedown, not click: it lands before the input's blur would
                 close the list under the pointer. */
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(s.code);
                }}
                onMouseEnter={() => setActive(i)}
                className={`flex cursor-pointer items-center justify-between px-3 py-3 text-base ${
                  i === active
                    ? "bg-bourbon-cream text-bourbon-deep"
                    : "text-bourbon-deep"
                }`}
              >
                <span>{s.name}</span>
                <span className="text-bourbon-stone text-xs tracking-widest">
                  {s.code}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p
        id={`${id}-status`}
        aria-live="polite"
        className="mt-1.5 text-sm leading-snug"
      >
        {chosen ? (
          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
            <Tick className="size-4" />
            Great news, we ship to {chosen.name}.
          </span>
        ) : notFound ? (
          <span className="text-red-600">
            We couldn&apos;t find that state. Start typing and pick it from the
            list.
          </span>
        ) : (
          <span className="text-bourbon-stone">
            Enter your state to see if we can ship to you.
          </span>
        )}
      </p>
    </div>
  );
}

function Tick({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M4.5 10.5l3.5 3.5 7.5-8" />
    </svg>
  );
}
