import { ShieldCheck } from "lucide-react";
import { useArchive } from "@/hooks/useArchive";
import { CLEARANCE_LEVELS } from "@/lib/clearance";

// The Fazbear Security badge in the header: picks how much of the archive
// the reader is cleared to see.
export default function ClearanceBadge() {
  const { clearance, setClearance } = useArchive();
  return (
    <fieldset className="security-badge">
      <legend className="sr-only">Clearance level, for spoilers</legend>
      <span aria-hidden="true" className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.2em] text-ink/70 pr-1">
        <ShieldCheck className="w-3.5 h-3.5" />
        <span className="hidden md:inline">Clearance</span>
      </span>
      {CLEARANCE_LEVELS.map(({ level, title, blurb }) => (
        <label key={level} title={blurb} className="clearance-option">
          <input
            type="radio"
            name="clearance"
            value={level}
            checked={clearance === level}
            onChange={() => setClearance(level)}
            className="sr-only peer"
          />
          <span className="clearance-chip">
            <span className="tabular-nums opacity-60 mr-1">{level + 1}</span>
            {title}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
