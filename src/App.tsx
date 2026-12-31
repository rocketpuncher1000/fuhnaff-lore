import { lazy, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import CardFullView from "./components/CardFullView";
import CardGrid from "./components/CardGrid";
import Footer from "./components/Footer";
import HeaderMenu from "./components/HeaderMenu";
import Pagination from "./components/Pagination";
import { ArchiveContext } from "./hooks/useArchive";
import { useRatings } from "./hooks/useRatings";
import { useStored } from "./hooks/useStored";
import { useUrlState } from "./hooks/useUrlState";
import { isClassified, type Clearance } from "./lib/clearance";
import { addLongText, buildIndex, fetchLore, gamesIn, preloadImages } from "./lib/lore";
import { buildVariants } from "./lib/variants";
import type { LoreCardData } from "./types/lore";

const NightShift = lazy(() => import("./components/NightShift"));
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

const ITEMS_PER_PAGE = 20;
const NO_CARDS: LoreCardData[] = [];

// Rare, brief "signal interference" — like a monitor hiccupping, not a
// constant tic. Skipped entirely for reduced-motion users rather than
// just relying on the CSS override, so no timers churn for nothing.
function useAmbientGlitch() {
  const [glitching, setGlitching] = useState(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timeoutId: number;
    function scheduleNext() {
      const delay = 25000 + Math.random() * 35000; // 25-60s
      timeoutId = window.setTimeout(() => {
        setGlitching(true);
        window.setTimeout(() => setGlitching(false), 450);
        scheduleNext();
      }, delay);
    }
    scheduleNext();
    return () => window.clearTimeout(timeoutId);
  }, []);
  return glitching;
}

function App() {
  const [loaded, setLoaded] = useState<LoreCardData[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // The case board waits for the long text: its red string comes from it,
  // and pins would jump if it arrived after the board was laid out.
  const [textSettled, setTextSettled] = useState(false);
  useEffect(() => {
    fetchLore().then(
      (entries) => {
        setLoaded(entries);
        // Without the long text, cards keep showing their short one.
        addLongText(entries)
          .then(setLoaded, (err) => console.warn("Long text didn't load:", err))
          .finally(() => setTextSettled(true));
      },
      (err) => {
        console.error(err);
        setLoadFailed(true);
      }
    );
  }, []);
  const cards = loaded ?? NO_CARDS;

  const { view, setFilters, openEntry, swapEntry, closeEntry } = useUrlState();
  const { enabled: ratingsEnabled, ratings, mine, rate } = useRatings();
  const [savedList, setSavedList] = useStored<string[]>("savedEntries", []);
  const [crtEnabled, setCrtEnabled] = useStored("crtEnabled", false);
  // New readers start as a night guard: surface lore only.
  const [storedClearance, setClearance] = useStored<Clearance>("clearance", 0);
  const clearance: Clearance = storedClearance === 1 || storedClearance === 2 ? storedClearance : 0;
  const archive = useMemo(() => ({ clearance, setClearance, ratings }), [clearance, setClearance, ratings]);
  const [quizOpen, setQuizOpen] = useState(false);
  const ambientGlitch = useAmbientGlitch();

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
      : view.board && "Case board";
    document.title = name ? `${name} | The FNAF Lore Archive` : "The FNAF Lore Archive";
  }, [openCard, clearance, view.board]);

  const quizCharacters = useMemo(
    () => cards.filter((c) => c.category === "character" && c.image && !isClassified(c, clearance)),
    [cards, clearance]
  );
  const closeQuiz = useCallback(() => setQuizOpen(false), []);

  let emptyMessage = "No files match. Try another search or game.";
  if (loadFailed) emptyMessage = "The archive didn't load. Check your connection and refresh the page.";
  else if (view.cat === "saved" && savedList.length === 0) emptyMessage = "Pin a file with the heart and it will wait for you here.";

  return (
    <ArchiveContext.Provider value={archive}>
      <div
        className={`relative isolate w-full min-h-screen desk ${crtEnabled ? "scanlines crt-mode" : ""} ${
          ambientGlitch ? "ambient-glitching" : ""
        }`}
      >
        <HeaderMenu
          tabs={tabs}
          category={view.cat}
          onCategory={(cat) => setFilters({ cat, board: "" })}
          searchQuery={view.q}
          onSearch={(q) => setFilters({ q })}
          game={view.game}
          onGame={(game) => setFilters({ game })}
          gameOptions={gameOptions}
          sort={view.sort}
          onSort={(sort) => setFilters({ sort })}
          canSortByFear={ratingsEnabled}
          onShuffle={() => openEntry(cards[Math.floor(Math.random() * cards.length)].id)}
          onNightShift={() => setQuizOpen(true)}
          boardOpen={!!view.board}
          onBoard={() => setFilters({ board: view.board || "all" })}
          ready={cards.length > 0}
          crtEnabled={crtEnabled}
          setCrtEnabled={setCrtEnabled}
        />

        <main>
          {view.board ? (
            loaded && textSettled ? (
              <Suspense fallback={<p className="p-10 text-center font-mono text-xs text-muted uppercase">Pinning up the board…</p>}>
                <CorkBoard
                  cards={cards}
                  index={index}
                  games={gameOptions}
                  thread={view.board}
                  onThread={(board) => setFilters({ board })}
                  onOpen={openEntry}
                  onClose={() => setFilters({ board: "" })}
                />
              </Suspense>
            ) : (
              <p className="p-10 text-center font-mono text-xs text-muted uppercase">
                {loadFailed ? "The archive didn't load. Check your connection and refresh the page." : "Pulling the files…"}
              </p>
            )
          ) : (
            <>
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

        <Footer />
      </div>

      {/* Outside the wrapper above: its CRT/glitch filters would otherwise pin
          these to the page instead of the screen. */}
      {openCard && (
        <CardFullView
          card={openCard}
          index={index}
          variants={variants}
          saved={savedIds.has(openCard.id)}
          onToggleSaved={toggleSaved}
          onOpen={openEntry}
          onSwap={swapEntry}
          onPickGame={(game) => setFilters({ cat: "all", game, q: "", entry: "" })}
          ratingsEnabled={ratingsEnabled}
          rating={ratings[openCard.id]}
          myRating={mine[openCard.id]}
          onRate={rate}
          onClose={closeEntry}
          onPrev={() => swapEntry(siblings[position - 1].id)}
          onNext={() => swapEntry(siblings[position + 1].id)}
          isFirst={position <= 0}
          isLast={position === siblings.length - 1}
          crtEnabled={crtEnabled}
        />
      )}

      {quizOpen && (
        <Suspense fallback={null}>
          <NightShift
            characters={quizCharacters}
            onClose={closeQuiz}
            onOpen={(id) => {
              closeQuiz();
              openEntry(id);
            }}
          />
        </Suspense>
      )}
    </ArchiveContext.Provider>
  );
}

export default App;
