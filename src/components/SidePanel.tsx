import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  BookOpen,
  Bot,
  Film,
  FolderOpen,
  Gamepad2,
  Heart,
  Joystick,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  Search,
  ShieldCheck,
  Shuffle,
  X,
  type LucideIcon,
} from "lucide-react";
import { useArchive } from "@/hooks/useArchive";
import { clearanceTitle } from "@/lib/clearance";
import ClearanceBadge from "./ClearanceBadge";
import SearchBox from "./SearchBox";

export type Tab = { value: string; label: string; count: number };

const TAB_ICONS: Record<string, LucideIcon> = {
  all: FolderOpen,
  character: Bot,
  place: MapPin,
  game: Gamepad2,
  book: BookOpen,
  movie: Film,
  saved: Heart,
};

type Props = {
  // On wide screens the panel sits beside the page and folds down to a strip
  // of icons. On narrow ones it's a drawer over the page.
  wide: boolean;
  expanded: boolean;
  onExpanded: (value: boolean) => void;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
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
  boardOpen: boolean;
  onBoard: () => void;
  gamesOpen: boolean;
  onGames: () => void;
  ready: boolean;
};

function Clock() {
  const [time, setTime] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 10_000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="font-mono text-xs text-muted tabular-nums">
      {time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true })}
    </span>
  );
}

type SelectProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [value: string, label: string][];
};

function Select({ label, value, onChange, options }: SelectProps) {
  return (
    <div className="relative flex items-center">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full appearance-none bg-paper text-ink font-mono text-xs tracking-wide uppercase px-3 py-2 pr-7 rounded-[2px] border border-ink/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-marquee cursor-pointer"
      >
        {options.map(([optionValue, text]) => (
          <option key={optionValue} value={optionValue} className="bg-paper text-ink normal-case">
            {text}
          </option>
        ))}
      </select>
      <span aria-hidden="true" className="pointer-events-none absolute right-2 text-ink text-[10px]">
        ▾
      </span>
    </div>
  );
}

type ItemProps = {
  icon: LucideIcon;
  label: string;
  mini: boolean;
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
  extra?: ReactNode;
};

function Item({ icon: Icon, label, mini, onClick, pressed, disabled, extra }: ItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      aria-label={mini ? label : undefined}
      title={mini ? label : undefined}
      disabled={disabled}
      className={`panel-item ${mini ? "justify-center" : ""}`}
    >
      <Icon aria-hidden="true" className="w-4 h-4 shrink-0" />
      {!mini && <span className="truncate">{label}</span>}
      {!mini && extra}
    </button>
  );
}

export default function SidePanel(props: Props) {
  const { wide, expanded, onExpanded, drawerOpen, onCloseDrawer, tabs, ready, boardOpen, gamesOpen } = props;
  const { clearance } = useArchive();
  const filesOpen = !boardOpen && !gamesOpen;
  const mini = wide && !expanded;
  const panelRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const wantsSearch = useRef(false);

  // Opened through the strip's search button: go straight to typing.
  useEffect(() => {
    if (!mini && wantsSearch.current) searchRef.current?.focus();
    wantsSearch.current = false;
  }, [mini]);

  // Drawer manners: focus moves in, Escape closes it, the page behind holds
  // still, and focus goes back to the menu button.
  const covering = !wide && drawerOpen;
  useEffect(() => {
    if (!covering) return;
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && onCloseDrawer();
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      opener?.focus();
    };
  }, [covering, onCloseDrawer]);

  // Picking somewhere to go puts the drawer away.
  const go = (action: () => void) => () => {
    onCloseDrawer();
    action();
  };

  const sortOptions: [string, string][] = [
    ["", "by release"],
    ["name", "A to Z"],
  ];
  if (props.canSortByFear) sortOptions.push(["fear", "highest threat"]);

  return (
    <>
      {covering && <div aria-hidden="true" onClick={onCloseDrawer} className="fixed inset-0 z-30 bg-black/65" />}
      <aside
        ref={panelRef}
        id="side-panel"
        aria-label="Archive menu"
        tabIndex={-1}
        inert={!wide && !drawerOpen}
        className={`side-panel outline-none ${
          wide
            ? `sticky top-0 shrink-0 ${mini ? "w-14" : "w-60"}`
            : `fixed inset-y-0 left-0 z-40 w-[min(18rem,86vw)] ${drawerOpen ? "" : "-translate-x-full invisible"}`
        }`}
      >
        <div className={`flex items-start gap-2 pt-3 pb-2 ${mini ? "justify-center" : "pl-4 pr-2"}`}>
          {!mini && (
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[9px] text-marquee tracking-[0.18em] uppercase flex items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-full bg-signal animate-rec-pulse" />
                Fazbear Ent., Inc.
              </p>
              <p className="font-display text-xl leading-tight text-parchment mt-1">The FNAF Lore Archive</p>
            </div>
          )}
          <button
            type="button"
            onClick={() => (wide ? onExpanded(!expanded) : onCloseDrawer())}
            aria-expanded={wide ? expanded : undefined}
            aria-controls={wide ? "side-panel" : undefined}
            aria-label={wide ? (expanded ? "Collapse the menu" : "Expand the menu") : "Close the menu"}
            title={wide ? (expanded ? "Collapse the menu" : "Expand the menu") : undefined}
            className="panel-toggle"
          >
            {!wide ? <X className="w-5 h-5" /> : expanded ? <PanelLeftClose className="w-5 h-5" /> : <PanelLeftOpen className="w-5 h-5" />}
          </button>
        </div>

        <nav aria-label="File sections" className="flex flex-col gap-0.5 pl-2">
          {tabs.map((tab) => (
            <Item
              key={tab.value}
              icon={TAB_ICONS[tab.value] ?? FolderOpen}
              label={tab.label}
              mini={mini}
              pressed={filesOpen && tab.value === props.category}
              onClick={go(() => props.onCategory(tab.value))}
              extra={ready && <span className="ml-auto tabular-nums opacity-60">{tab.count}</span>}
            />
          ))}
          <div className="mt-2 pt-2 border-t border-hairline flex flex-col gap-0.5">
            <Item icon={Pin} label="Case board" mini={mini} pressed={boardOpen} onClick={go(props.onBoard)} />
            <Item icon={Joystick} label="Minigames" mini={mini} pressed={gamesOpen} onClick={go(props.onGames)} />
            <Item icon={Shuffle} label="Random file" mini={mini} disabled={!ready} onClick={go(props.onShuffle)} />
          </div>
        </nav>

        {/* The filters only act on the file drawer. */}
        {filesOpen &&
          (mini ? (
            <div className="mt-2 pt-2 pl-2 border-t border-hairline">
              <Item
                icon={Search}
                label="Search and filter"
                mini
                onClick={() => {
                  wantsSearch.current = true;
                  onExpanded(true);
                }}
              />
            </div>
          ) : (
            <div className="mt-3 pt-3 px-3 border-t border-hairline flex flex-col gap-2">
              {wide && <SearchBox value={props.searchQuery} onChange={props.onSearch} inputRef={searchRef} />}
              <Select
                label="Filter by game"
                value={props.game}
                onChange={props.onGame}
                options={[["", "all games"], ...props.gameOptions.map((g): [string, string] => [g, g])]}
              />
              <Select label="Sort files" value={props.sort} onChange={props.onSort} options={sortOptions} />
            </div>
          ))}

        <div className={`mt-auto pt-4 pb-3 ${mini ? "pl-2" : "px-3"}`}>
          {mini ? (
            <Item
              icon={ShieldCheck}
              label={`Clearance: ${clearanceTitle(clearance)}. Expand the menu to change it`}
              mini
              onClick={() => onExpanded(true)}
            />
          ) : (
            <>
              <ClearanceBadge />
              <p className="mt-2 flex justify-end px-1">
                <Clock />
              </p>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
