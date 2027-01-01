import { memo } from "react";
import { LED_GHOST, LED_HEIGHT, LED_WIDTH, ledPath } from "./led";

type Props = { text: string; label?: string; className?: string };

const LedChar = memo(({ char, at }: { char: string; at: number }) => (
  <g transform={`translate(${at * LED_WIDTH} 0)`}>
    {char !== ":" && <path d={LED_GHOST} opacity={0.1} />}
    <path d={ledPath(char)} />
  </g>
));

// Text on a digital scoreboard. Size it with a height class; the colour is the
// text colour.
export default function LedText({ text, label, className = "" }: Props) {
  return (
    <svg
      role="img"
      aria-label={label ?? text.trim()}
      viewBox={`0 0 ${text.length * LED_WIDTH - 2} ${LED_HEIGHT}`}
      className={`led-text ${className}`}
      fill="currentColor"
    >
      {[...text].map((char, i) => (
        <LedChar key={i} char={char} at={i} />
      ))}
    </svg>
  );
}
