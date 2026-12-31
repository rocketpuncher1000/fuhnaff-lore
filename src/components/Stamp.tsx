export type StampKind = "CONFIDENTIAL" | "DECOMMISSIONED" | "SALVAGED" | "HAZARD" | "CLASSIFIED" | "UNSOLVED" | "SEALED";

type Props = { kind: StampKind; className?: string; tilt?: number };

// A red rubber stamp. Purely decorative: the same fact is always said in text
// nearby, so it's hidden from screen readers.
export default function Stamp({ kind, className = "", tilt = -8 }: Props) {
  return (
    <span aria-hidden="true" className={`stamp ${className}`} style={{ rotate: `${tilt}deg` }}>
      {kind}
    </span>
  );
}
