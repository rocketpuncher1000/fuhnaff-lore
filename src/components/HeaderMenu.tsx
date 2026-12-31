import { useEffect, useState } from "react";
import { Moon, Shuffle, Tv } from "lucide-react";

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
  "appearance-none bg-panel-raised text-parchment font-mono text-xs tracking-wide uppercase px-3 py-2 pr-7 rounded-sm border border-hairline focus:outline-none focus:border-marquee cursor-pointer";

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
          <option key={optionValue} value={optionValue} className="bg-panel text-parchment normal-case">
            {text}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-2 text-marquee text-[10px]">▾</span>
    </div>
  );
}

export default function HeaderMenu(props: HeaderMenuProps) {
  const { tabs, category, game, gameOptions, sort, ready, crtEnabled } = props;
  const sortOptions: [string, string][] = [
    ["", "by release"],
    ["name", "A to Z"],
  ];
  if (props.canSortByFear) sortOptions.push(["fear", "most feared"]);

  return (
    <header className="w-full sm:sticky top-0 z-20">
      {/* monitor bezel */}
      <div className="bg-panel border-b border-hairline px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 min-w-0">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="absolute inline-flex h-full w-full rounded-full bg-signal animate-rec-pulse" />
          </span>
          <span className="hidden sm:block font-mono text-[10px] text-signal tracking-widest shrink-0">REC</span>
          <h1 className="font-display text-2xl sm:text-4xl tracking-wide text-parchment truncate">
            THE FNAF LORE ARCHIVE
          </h1>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <Clock />
          <button type="button" onClick={props.onNightShift} disabled={!ready} className={iconButton}>
            <Moon className="w-4 h-4" />
            <span className="sr-only sm:not-sr-only">Night shift quiz</span>
          </button>
          <button
            type="button"
            onClick={props.onShuffle}
            disabled={!ready}
            aria-label="Open a random card"
            title="Open a random card"
            className={iconButton}
          >
            <Shuffle className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => props.setCrtEnabled(!crtEnabled)}
            aria-pressed={crtEnabled}
            aria-label="Toggle CRT display effect"
            title="Toggle CRT display effect"
            className={`${iconButton} ${crtEnabled ? "border-marquee text-marquee bg-marquee/10" : ""}`}
          >
            <Tv className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* camera-switcher controls */}
      <div className="w-full bg-panel-raised border-b border-hairline py-2.5 px-4 sm:px-8 flex flex-wrap items-center gap-3">
        <nav aria-label="Categories" className="flex flex-wrap gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              aria-pressed={tab.value === category}
              onClick={() => props.onCategory(tab.value)}
              className={`font-mono text-xs px-2.5 py-2 rounded-sm border cursor-pointer transition-colors ${
                tab.value === category
                  ? "bg-marquee text-void border-marquee"
                  : "text-muted border-hairline hover:text-parchment hover:border-marquee-dim"
              }`}
            >
              {tab.label} {ready && <span className="tabular-nums opacity-75">{tab.count}</span>}
            </button>
          ))}
        </nav>

        <Select
          label="Filter by game"
          value={game}
          onChange={props.onGame}
          options={[["", "all games"], ...gameOptions.map((g): [string, string] => [g, g])]}
        />
        <Select label="Sort cards" value={sort} onChange={props.onSort} options={sortOptions} />

        <div className="relative flex items-center flex-1 min-w-[140px] max-w-xs">
          <span className="absolute left-3 font-mono text-xs text-muted">$</span>
          <input
            type="search"
            aria-label="Search the archive"
            value={props.searchQuery}
            onChange={(e) => props.onSearch(e.target.value)}
            placeholder="search feed_"
            className="w-full bg-panel text-parchment font-mono text-xs pl-6 pr-3 py-2 rounded-sm border border-hairline placeholder:text-muted focus:outline-none focus:border-marquee"
          />
        </div>
      </div>
    </header>
  );
}
