import type { ReactNode } from "react";

type Props = { children: ReactNode; className?: string; tilt?: number; tone?: "yellow" | "pink" };

// A handwritten note stuck to the file, for tips and asides.
export default function StickyNote({ children, className = "", tilt = 1.5, tone = "yellow" }: Props) {
  return (
    <aside className={`sticky-note ${tone === "pink" ? "sticky-pink" : ""} ${className}`} style={{ rotate: `${tilt}deg` }}>
      {children}
    </aside>
  );
}
