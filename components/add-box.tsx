"use client";
import { useRef, useState } from "react";
import { titleCase } from "@/lib/title-case";
import { Input } from "./ui";

/**
 * A box that adds what you type with no Add button (owner's rule: only deletes confirm).
 * It adds on Enter, when you leave the box, or right away when you pick a suggestion from `list`.
 * What's added is put in Title Case (owner's rule, same as the journal).
 * `onAdd` returns false to keep the text (e.g. it failed); anything else clears the box.
 */
export function AddBox({
  onAdd,
  pick,
  placeholder,
  label,
  list,
  disabled = false,
  maxLength = 200,
  className,
  onTyping,
}: {
  onAdd: (text: string) => Promise<boolean | void> | boolean | void;
  /** Add at once when a suggestion is picked and this says yes. */
  pick?: (text: string) => boolean;
  placeholder: string;
  label: string;
  list?: string;
  disabled?: boolean;
  maxLength?: number;
  className?: string;
  onTyping?: (text: string) => void;
}) {
  const [text, setText] = useState("");
  const busy = useRef(false);
  const submit = async (v = text) => {
    const t = titleCase(v.trim());
    if (!t || busy.current || disabled) return;
    busy.current = true;
    try {
      const keep = (await onAdd(t)) === false;
      if (!keep) {
        setText("");
        onTyping?.("");
      }
    } finally {
      busy.current = false;
    }
  };
  return (
    <Input
      aria-label={label}
      list={list}
      value={text}
      disabled={disabled}
      maxLength={maxLength}
      placeholder={placeholder}
      enterKeyHint="done"
      className={className}
      onChange={(e) => {
        const v = e.target.value;
        setText(v);
        onTyping?.(v);
        // A pick from the suggestion list isn't typed key by key: add it right away.
        const kind = (e.nativeEvent as InputEvent).inputType ?? "";
        if (pick && kind !== "insertText" && !kind.startsWith("delete") && pick(v)) void submit(v);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          void submit();
        }
      }}
      onBlur={() => void submit()}
    />
  );
}
