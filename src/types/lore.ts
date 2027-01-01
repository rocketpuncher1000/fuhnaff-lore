// can be extended
export type LoreCardType = "character" | "place" | "movie" | "book" | "game";

export interface BaseLoreCard {
  id: string; // "<category>/<slug>", e.g. "character/circus-baby"
  name: string;
  category: LoreCardType;
  image?: string;
  // Address of a short MP4 that plays in place of the picture on the open
  // card, e.g. "/media/foxy-run.mp4". The picture shows until it loads.
  video?: string;
  // A YouTube video, offered under the file's text. See lib/lore/media.mjs.
  trailer?: { id: string; channel: string; title: string };
  shortDescription: string;
  longDescription?: string;
  // Which FNAF games this entry is tied to (e.g. ["FNaF 1", "FNaF 2"]),
  // derived from the wiki's own category tags. Lets the UI cross-link and
  // filter lore by game regardless of category (character/place/movie/...).
  appearsIn: string[];
}

// Character-specific
export interface CharacterData extends BaseLoreCard {
  category: "character";
  game: string; // debut game
  type: string;
}

// Place-specific
export interface PlaceData extends BaseLoreCard {
  category: "place";
  location: string;
}

// Movie-specific
export interface MovieData extends BaseLoreCard {
  category: "movie";
  releaseDate: string;
}

// Book-specific
export interface BookData extends BaseLoreCard {
  category: "book";
  author: string;
}

// Game-specific
export interface GameData extends BaseLoreCard {
  category: "game";
  releaseDate: string;
}

// Union of all card types
export type LoreCardData = CharacterData | PlaceData | MovieData | BookData | GameData;

export type Rating = { average: number; votes: number };
