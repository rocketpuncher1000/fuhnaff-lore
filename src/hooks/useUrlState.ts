import { useCallback, useEffect, useState } from "react";

// The view lives in the address bar, so any card or filter can be shared and
// the browser's Back button closes a card instead of leaving the site.
// board: which corkboard thread is up, play: which minigame ("all" for the
// arcade). Both are "" when the file drawer is open.
export type View = {
  cat: string;
  game: string;
  q: string;
  sort: string;
  page: number;
  entry: string;
  board: string;
  play: string;
};

const DEFAULTS: View = { cat: "all", game: "", q: "", sort: "", page: 1, entry: "", board: "", play: "" };

function readView(): View {
  const params = new URLSearchParams(window.location.search);
  return {
    cat: params.get("cat") ?? DEFAULTS.cat,
    game: params.get("game") ?? "",
    q: params.get("q") ?? "",
    sort: params.get("sort") ?? "",
    page: Math.max(1, Math.floor(Number(params.get("page"))) || 1),
    entry: params.get("entry") ?? "",
    board: params.get("board") ?? "",
    play: params.get("play") ?? "",
  };
}

function toUrl(view: View): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(DEFAULTS) as (keyof View)[]) {
    if (view[key] !== DEFAULTS[key]) params.set(key, String(view[key]));
  }
  // Slashes are legal in a query string; keep entry ids readable.
  const query = params.toString().replaceAll("%2F", "/").replaceAll("%3A", ":");
  return window.location.pathname + (query ? `?${query}` : "");
}

// How many history steps were taken since the grid was last on screen.
const depth = () => (window.history.state?.depth as number | undefined) ?? 0;

export function useUrlState() {
  const [view, setView] = useState(readView);

  useEffect(() => {
    const onPopState = () => setView(readView());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const apply = useCallback((patch: Partial<View>, push: boolean) => {
    const next = { ...readView(), ...patch };
    if (push) window.history.pushState({ depth: depth() + 1 }, "", toUrl(next));
    else window.history.replaceState({ depth: next.entry ? depth() : 0 }, "", toUrl(next));
    setView(next);
  }, []);

  const setFilters = useCallback((patch: Partial<View>) => apply({ page: 1, ...patch }, false), [apply]);
  // Its own step in the history, so Back leaves the board, a case on it or a
  // minigame.
  const openPlace = useCallback((place: { board: string } | { play: string }) => {
    const next = { ...readView(), page: 1, entry: "", board: "", play: "", ...place };
    window.history.pushState({ depth: 0 }, "", toUrl(next));
    setView(next);
    window.scrollTo(0, 0);
  }, []);
  const openBoard = useCallback((board: string) => openPlace({ board }), [openPlace]);
  const openGame = useCallback((play: string) => openPlace({ play }), [openPlace]);
  const openEntry = useCallback((id: string) => apply({ entry: id }, true), [apply]);
  const swapEntry = useCallback((id: string) => apply({ entry: id }, false), [apply]);
  const closeEntry = useCallback(() => {
    if (depth() > 0) window.history.go(-depth());
    else apply({ entry: "" }, false); // arrived on a shared link
  }, [apply]);

  return { view, setFilters, openBoard, openGame, openEntry, swapEntry, closeEntry };
}
