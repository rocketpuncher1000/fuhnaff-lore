import { Menu, X } from "lucide-react";
import { lazy, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import CardFullView from "./components/CardFullView";
import CardGrid from "./components/CardGrid";
import Footer from "./components/Footer";
import Pagination from "./components/Pagination";
import SearchBox from "./components/SearchBox";
import SidePanel from "./components/SidePanel";
import { ArchiveContext } from "./hooks/useArchive";
import { useMediaQuery } from "./hooks/useMediaQuery";
import { useRatings } from "./hooks/useRatings";
import { useStored } from "./hooks/useStored";
import { useUrlState } from "./hooks/useUrlState";
import { isClassified, type Clearance } from "./lib/clearance";
import { buildIndex, gamesIn, loadLongText, loadLore, preloadImages, withLongText } from "./lib/lore";
import { buildVariants } from "./lib/variants";
import type { LoreCardData } from "./types/lore";

const GamesPage = lazy(() => import("./games/GamesPage"));
const CorkBoard = lazy(() => import("./components/CorkBoard"));

const CATEGORY_TABS = [
  { value: "all", label: "All files" },
  { value: "character", label: "Animatronics" },
  { value: "place", label: "Locations" },
  { value: "game", label: "Games" },
  { value: "book", label: "Books" },
  { value: "movie", label: "Films" },
  { value: "saved", label: "Pinned" },
];

const GAME_TITLES: Record<string, string> = { "whack-a-plush": "Whack-a-Plush", "night-shift": "Night shift quiz", "pizza-box-tower": "Pizza Box Tower", "run-foxy-run": "Run, Foxy, Run!" };

const ITEMS_PER_PAGE = 20;
const NO_CARDS: LoreCardData[] = [];

function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <button
      type="button"
      onClick={onClear}
      aria-label={`Clear filter: ${label}`}
      className="flex items-center gap-1.5 max-w-full font-mono text-xs text-ink bg-manila hover:brightness-110 px-2 py-1 rounded-[3px] cursor-pointer focus-visible:outline-2 focus-visible:outline-amber"
    >
      <span className="truncate">{label}</span>
      <X aria-hidden="true" className="w-3 h-3 shrink-0" />
    </button>
  );
}

function App() {
  const [loaded, setLoaded] = useState<LoreCardData[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // The case board waits for the long text: its red string comes from it,
  // and pins would jump if it arrived after the board was laid out.
  const [long, setLong] = useState<Record<string, string> | null>(null);
  const [textSettled, setTextSettled] = useState(false);
  useEffect(() => {
    loadLore(setLoaded).catch((err) => {
      console.error(err);
      setLoadFailed(true);
    });
    // Without the long text, cards keep showing their short one.
    loadLongText(setLong)
      .catch((err) => console.warn("Long text didn't load:", err))
      .finally(() => setTextSettled(true));
  }, []);
  const cards = useMemo(() => (loaded && long ? withLongText(loaded, long) : (loaded ?? NO_CARDS)), [loaded, long]);

  const { view, setFilters, openBoard, openGame, openEntry, swapEntry, closeEntry } = useUrlState();
  const { enabled: ratingsEnabled, ratings, mine, rate } = useRatings();
  const [savedList, setSavedList] = useStored<string[]>("savedEntries", []);
  const wide = useMediaQuery("(min-width: 768px)");
  const [menuExpanded, setMenuExpanded] = useStored("menuExpanded", window.innerWidth >= 1100);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  // New readers start as a night guard: surface lore only.
  const [storedClearance, setClearance] = useStored<Clearance>("clearance", 0);
  const clearance: Clearance = storedClearance === 1 || storedClearance === 2 ? storedClearance : 0;
  const archive = useMemo(() => ({ clearance, setClearance, ratings }), [clearance, setClearance, ratings]);

  const savedIds = useMemo(() => new Set(savedList), [savedList]);
  const toggleSaved = useCallback(
    (id: string) => setSavedList((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])),
    [setSavedList]
  );

  const index = useMemo(() => buildIndex(cards), [cards]);
  const variants = useMemo(() => buildVariants(cards), [cards]);
  const gameOptions = useMemo(() => gamesIn(cards), [cards]);

  // Search and game apply to every tab, so each tab can show how many
  // matches it holds.
  const query = useDeferredValue(view.q).trim().toLowerCase();
  const matches = useMemo(
    () =>
      cards.filter(
        (card) =>
          (!view.game || card.appearsIn.includes(view.game)) &&
          (!query || card.name.toLowerCase().includes(query) || card.shortDescription.toLowerCase().includes(query))
      ),
    [cards, view.game, query]
  );

  const inTab = useCallback(
    (tab: string) => (card: LoreCardData) =>
      tab === "all" || (tab === "saved" ? savedIds.has(card.id) : card.category === tab),
    [savedIds]
  );
  const tabs = CATEGORY_TABS.map((tab) => ({ ...tab, count: matches.filter(inTab(tab.value)).length }));

  const visible = useMemo(() => {
    const list = matches.filter(inTab(view.cat));
    if (view.sort === "name") return list.sort((a, b) => a.name.localeCompare(b.name));
    if (view.sort === "fear") {
      const score = (card: LoreCardData) => ratings[card.id]?.average ?? 0;
      const votes = (card: LoreCardData) => ratings[card.id]?.votes ?? 0;
      return list.sort((a, b) => score(b) - score(a) || votes(b) - votes(a));
    }
    // A name match beats a mention somewhere in the text.
    if (query) {
      const inName = (card: LoreCardData) => Number(card.name.toLowerCase().includes(query));
      return list.sort((a, b) => inName(b) - inName(a));
    }
    return list;
  }, [matches, inTab, view.cat, view.sort, ratings, query]);

  const totalPages = Math.max(1, Math.ceil(visible.length / ITEMS_PER_PAGE));
  const page = Math.min(view.page, totalPages);
  const pageCards = visible.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);
  const goToPage = (n: number) => {
    setFilters({ page: n });
    window.scrollTo({ top: 0 });
  };

  // Previous/next walks the list on screen, or the entry's own category when
  // it was reached by a link from outside that list.
  const openCard = index.byId.get(view.entry);
  const siblings = useMemo(() => {
    if (!openCard || visible.includes(openCard)) return visible;
    return cards.filter((c) => c.category === openCard.category);
  }, [openCard, visible, cards]);
  const position = openCard ? siblings.indexOf(openCard) : -1;

  // Fetch, while the browser is idle, the pictures a visitor is likely to
  // want next: the next page of cards, and the cards either side of an open
  // one. Widths match what LoreCard and CardFullView ask for.
  const nextPageImages = visible.slice(page * ITEMS_PER_PAGE, (page + 1) * ITEMS_PER_PAGE).map((c) => c.image).join("\n");
  useEffect(() => preloadImages(nextPageImages.split("\n"), 440), [nextPageImages]);
  const neighbourImages = openCard
    ? [siblings[position - 1]?.image, siblings[position + 1]?.image].filter(Boolean).join("\n")
    : "";
  useEffect(() => preloadImages(neighbourImages.split("\n"), 1000), [neighbourImages]);

  useEffect(() => {
    const name = openCard
      ? isClassified(openCard, clearance)
        ? "Classified file"
        : openCard.name
      : view.board
        ? "Case board"
        : view.play && (GAME_TITLES[view.play] ?? "Minigames");
    document.title = name ? `${name} | The FNAF Lore Archive` : "The FNAF Lore Archive";
  }, [openCard, clearance, view.board, view.play]);

  // The board and the 3D games fit the window instead of scrolling.
  const fillsScreen = !!view.board || ["whack-a-plush", "pizza-box-tower", "run-foxy-run"].includes(view.play);

  let emptyMessage = "No files match. Try another search or game.";
  if (loadFailed) emptyMessage = "The archive didn't load. Check your connection and refresh the page.";
  else if (view.cat === "saved" && savedList.length === 0) emptyMessage = "Pin a file with the heart and it will wait for you here.";

  return (
    <ArchiveContext.Provider value={archive}>
      <div className="desk isolate flex w-full min-h-dvh">
        <SidePanel
          wide={wide}
          expanded={menuExpanded}
          onExpanded={setMenuExpanded}
          drawerOpen={drawerOpen}
          onCloseDrawer={closeDrawer}
          tabs={tabs}
          category={view.cat}
          onCategory={(cat) => setFilters({ cat, board: "", play: "" })}
          searchQuery={view.q}
          onSearch={(q) => setFilters({ q })}
          game={view.game}
          onGame={(game) => setFilters({ game })}
          gameOptions={gameOptions}
          sort={view.sort}
          onSort={(sort) => setFilters({ sort })}
          canSortByFear={ratingsEnabled}
          onShuffle={() => openEntry(cards[Math.floor(Math.random() * cards.length)].id)}
          boardOpen={!!view.board}
          onBoard={() => view.board !== "all" && openBoard("all")}
          gamesOpen={!!view.play}
          onGames={() => view.play !== "all" && openGame("all")}
          ready={cards.length > 0}
        />

        <div
          inert={!wide && drawerOpen}
          className={`min-w-0 flex-1 flex flex-col ${fillsScreen ? "h-dvh" : "min-h-dvh"}`}
        >
          {/* A minigame has its own bar, with the way back to the arcade. */}
          {!wide && (!view.play || view.play === "all") && (
            <div className="sticky top-0 z-20 shrink-0 h-13 px-1.5 pr-3 flex items-center gap-1.5 bg-panel border-b border-hairline">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-expanded={drawerOpen}
                aria-controls="side-panel"
                aria-label="Open the menu"
                className="panel-toggle text-parchment"
              >
                <Menu className="w-5 h-5" />
              </button>
              {view.board || view.play ? (
                <p className="font-display text-lg text-parchment">{view.board ? "Case board" : "Minigames"}</p>
              ) : (
                <SearchBox value={view.q} onChange={(q) => setFilters({ q })} />
              )}
            </div>
          )}

          <main className={`flex-1 ${fillsScreen ? "min-h-0 flex flex-col" : ""}`}>
            {view.play ? (
              <Suspense fallback={<p className="p-10 text-center font-mono text-xs text-muted uppercase">Opening the arcade…</p>}>
                <GamesPage play={view.play} active={!openCard} cards={cards} onPlay={openGame} onBack={() => openGame("all")} onOpen={openEntry} />
              </Suspense>
            ) : view.board ? (
              loaded && textSettled ? (
                <Suspense fallback={<p className="p-10 text-center font-mono text-xs text-muted uppercase">Pinning up the board…</p>}>
                  <CorkBoard
                    cards={cards}
                    index={index}
                    games={gameOptions}
                    thread={view.board}
                    // Opening a folder from the full board is a step Back can undo.
                    onThread={(board) => (view.board === "all" ? openBoard(board) : setFilters({ board }))}
                    onOpen={openEntry}
                  />
                </Suspense>
              ) : (
                <p className="p-10 text-center font-mono text-xs text-muted uppercase">
                  {loadFailed ? "The archive didn't load. Check your connection and refresh the page." : "Pulling the files…"}
                </p>
              )
            ) : (
              <>
                <div className="px-4 sm:px-7 pt-4 sm:pt-6 flex flex-wrap items-baseline gap-x-3 gap-y-2">
                  <h1 className="w-full font-display text-2xl text-parchment md:sr-only">The FNAF Lore Archive</h1>
                  <h2 className="font-mono text-xs md:font-display md:text-2xl text-marquee md:text-parchment uppercase md:normal-case tracking-wide">
                    {CATEGORY_TABS.find((t) => t.value === view.cat)?.label ?? "Files"}
                  </h2>
                  {loaded && (
                    <p role="status" className="font-mono text-xs text-muted tabular-nums">
                      {visible.length} {visible.length === 1 ? "file" : "files"}
                    </p>
                  )}
                  {/* The filters can be out of sight in the panel, so what's narrowing the list shows here. */}
                  {view.game && <FilterChip label={view.game} onClear={() => setFilters({ game: "" })} />}
                  {view.q && <FilterChip label={`“${view.q}”`} onClear={() => setFilters({ q: "" })} />}
                </div>
                <CardGrid
                  cards={loaded || loadFailed ? pageCards : null}
                  savedIds={savedIds}
                  ratings={ratings}
                  clearance={clearance}
                  emptyMessage={emptyMessage}
                  onOpen={openEntry}
                  onToggleSaved={toggleSaved}
                />
                {totalPages > 1 && (
                  <Pagination
                    currentPage={page}
                    totalPages={totalPages}
                    onPrev={() => goToPage(page - 1)}
                    onNext={() => goToPage(page + 1)}
                  />
                )}
              </>
            )}
          </main>

          {!view.board && (!view.play || view.play === "all") && <Footer />}
        </div>
      </div>

      {openCard && (
        <CardFullView
          card={openCard}
          index={index}
          variants={variants}
          saved={savedIds.has(openCard.id)}
          onToggleSaved={toggleSaved}
          onOpen={openEntry}
          onSwap={swapEntry}
          onPickGame={(game) => setFilters({ cat: "all", game, q: "", entry: "", board: "", play: "" })}
          ratingsEnabled={ratingsEnabled}
          rating={ratings[openCard.id]}
          myRating={mine[openCard.id]}
          onRate={rate}
          onClose={closeEntry}
          onPrev={() => swapEntry(siblings[position - 1].id)}
          onNext={() => swapEntry(siblings[position + 1].id)}
          isFirst={position <= 0}
          isLast={position === siblings.length - 1}
        />
      )}
    </ArchiveContext.Provider>
  );
}

export default App;
