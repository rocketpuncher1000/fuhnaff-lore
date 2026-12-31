import { useMemo } from "react";
import { clearanceTitle, type Clearance } from "@/lib/clearance";

// Black marker over text the reader's clearance doesn't cover. The hidden
// text is never in the page; only its rough length is, so the bars look like
// they cover real words.

// Same length in, same bars out, so they don't jump around on re-render.
function seeded(length: number) {
  let x = length * 9301 + 49297;
  return () => {
    x = (x * 9301 + 49297) % 233280;
    return x / 233280;
  };
}

type BlockProps = { length: number; level: Clearance; onReveal: () => void };

// A whole redacted paragraph, with a button to read just this one.
export function RedactedBlock({ length, level, onReveal }: BlockProps) {
  const lines = useMemo(() => {
    const random = seeded(length);
    const count = Math.max(1, Math.min(8, Math.round(length / 90)));
    return Array.from({ length: count }, (_, i) => (i === count - 1 ? 30 + random() * 40 : 82 + random() * 18));
  }, [length]);
  return (
    <div className="redacted-block relative">
      <div aria-hidden="true" className="flex flex-col gap-1.5 py-1">
        {lines.map((width, i) => (
          <span key={i} className="redaction-bar h-[1.1em]" style={{ width: `${width}%` }} />
        ))}
      </div>
      <button type="button" onClick={onReveal} className="override-button absolute inset-0 m-auto w-fit h-fit">
        <span className="sr-only">This paragraph needs {clearanceTitle(level)} clearance. </span>
        Override clearance
      </button>
    </div>
  );
}

type InlineProps = { text: string; onReveal?: () => void };

// A blacked-out name inside a sentence. A button when it can be revealed.
export function RedactedTerm({ text, onReveal }: InlineProps) {
  const width = `${Math.max(3, text.length * 0.55)}em`;
  if (!onReveal) {
    return (
      <span className="redaction-bar inline-block h-[0.95em] align-[-0.1em]" style={{ width }}>
        <span className="sr-only">redacted name</span>
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onReveal}
      title="Override clearance for this paragraph"
      className="redaction-bar inline-block h-[0.95em] align-[-0.1em] cursor-pointer"
      style={{ width }}
    >
      <span className="sr-only">Redacted name. Override clearance for this paragraph.</span>
    </button>
  );
}
