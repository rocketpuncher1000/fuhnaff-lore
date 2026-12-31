import { useEffect, useState } from "react";
import { Moon, Pin, Search, Shuffle, Tv } from "lucide-react";
import ClearanceBadge from "./ClearanceBadge";

export type Tab = { value: string; label: string; count: number };

type HeaderMenuProps = {
  tabs: Tab[];
  category: string;
  onCategory: (value: string) => void;
  searchQuery: string;
  onSearch: (value: string) => void;
  game: string;
  onGame: (value: string) => void;
  gameOptions: string[];
  sort: string;
  onSort: (value: string) => void;
  canSortByFear: boolean;
  onShuffle: () => void;
  onNightShift: () => void;
  boardOpen: boolean;
  onBoard: () => void;
  ready: boolean;
  crtEnabled: boolean;
  setCrtEnabled: (value: boolean) => void;
};

function Clock() {
  const [time, setTime] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="hidden sm:block font-mono text-xs text-muted tabular-nums">
      {time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true })}
    </span>
  );
}

const selectClasses =
  "appearance-none bg-paper text-ink font-mono text-xs tracking-wide uppercase px-3 py-2 pr-7 rounded-[2px] border border-ink/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink cursor-pointer";

const iconButton =
  "flex items-center gap-2 p-1.5 rounded-sm border border-hairline text-muted hover:text-parchment hover:border-marquee-dim transition-colors cursor-pointer disabled:opacity-40 font-mono text-xs";

type SelectProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [value: string, label: string][];
};

function Select({ label, value, onChange, options }: SelectProps) {
  return (
    <div className="relative flex items-center">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={selectClasses}>
        {options.map(([optionValue, text]) => (
          <option key={optionValue} value={optionValue} className="bg-paper text-ink normal-case">
            {text}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-2 text-ink text-[10px]">▾</span>
    </div>
  );
}

export default function HeaderMenu(props: HeaderMenuProps) {
  const { tabs, category, game, gameOptions, sort, ready, crtEnabled, boardOpen } = props;
  const sortOptions: [string, string][] = [
    ["", "by release"],
    ["name", "A to Z"],
  ];
  if (props.canSortByFear) sortOptions.push(["fear", "highest threat"]);

  return (
    <header className="w-full sm:sticky top-0 z-20">
      {/* corporate letterhead */}
      <div className="bg-panel border-b border-hairline px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <p className="font-mono text-[9px] sm:text-[10px] text-marquee tracking-[0.25em] uppercase flex items-center gap-2">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-full w-full rounded-full bg-signal animate-rec-pulse" />
            </span>
            Fazbear Entertainment, Inc. · Corporate archive
          </p>
          <h1 className="font-display text-2xl sm:text-4xl text-parchment truncate mt-0.5">The FNAF Lore Archive</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <ClearanceBadge />
          <Clock />
          <button type="button" onClick={props.onNightShift} disabled={!ready} className={iconButton}>
            <Moon className="w-4 h-4" />
            <span className="sr-only lg:not-sr-only">Night shift quiz</span>
          </button>
          <button
            type="button"
            onClick={props.onShuffle}
            disabled={!ready}
            aria-label="Pull a random file"
            title="Pull a random file"
            className={iconButton}
          >
            <Shuffle className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => props.setCrtEnabled(!crtEnabled)}
            aria-pressed={crtEnabled}
            aria-label="View through the security monitor"
            title="View through the security monitor"
            className={`${iconButton} ${crtEnabled ? "border-crt text-crt bg-crt/10" : ""}`}
          >
            <Tv className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* filing cabinet: folder tabs over the open drawer */}
      <div className="bg-panel px-2 sm:px-8 pt-3">
        <nav aria-label="File sections" className="flex gap-0.5 overflow-x-auto scrollbar-none -mb-px">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              aria-pressed={!boardOpen && tab.value === category}
              onClick={() => props.onCategory(tab.value)}
              className="folder-tab"
            >
              {tab.label}
              {ready && <span className="tabular-nums opacity-60 ml-1.5">{tab.count}</span>}
            </button>
          ))}
          {/* the corkboard: a drawer of its own */}
          <button
            type="button"
            aria-pressed={boardOpen}
            onClick={props.onBoard}
            className="folder-tab flex items-center gap-1.5 ml-2"
          >
            <Pin aria-hidden="true" className="w-3.5 h-3.5" />
            Case board
          </button>
        </nav>
      </div>
      {/* The board brings its own drawer of tools. */}
      {!boardOpen && (
        <div className="folder-drawer w-full py-2.5 px-4 sm:px-8 flex flex-wrap items-center gap-3">
          <Select
            label="Filter by game"
            value={game}
            onChange={props.onGame}
            options={[["", "all games"], ...gameOptions.map((g): [string, string] => [g, g])]}
          />
          <Select label="Sort files" value={sort} onChange={props.onSort} options={sortOptions} />

          <div className="relative flex items-center flex-1 min-w-[140px] max-w-xs">
            <Search aria-hidden="true" className="absolute left-2.5 w-3.5 h-3.5 text-ink/60" />
            <input
              type="search"
              aria-label="Search the archive"
              value={props.searchQuery}
              onChange={(e) => props.onSearch(e.target.value)}
              placeholder="search the files"
              className="w-full bg-paper text-ink font-mono text-xs pl-8 pr-3 py-2 rounded-[2px] border border-ink/25 placeholder:text-ink/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink"
            />
          </div>
        </div>
      )}
    </header>
  );
}
