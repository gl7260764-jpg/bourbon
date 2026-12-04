// Shapes shared by the trending-bottles page (client) and its API (server).
// Must stay free of server-only imports so it is safe in the browser bundle.

export interface TrendingSource {
  url: string;
  title: string;
}

export interface TrendingBottle {
  name: string;
  distillery: string;
  category: string;
  /** A few words: the main reason it's in demand. */
  demandSignal: string;
  why: string;
  priceRange: string;
  /** Only pages the web search actually opened. Empty means unverified. */
  sources: TrendingSource[];
}

export interface ResearchRun {
  id: string;
  /** ISO timestamp. */
  at: string;
  model: string;
  bottles: TrendingBottle[];
  /** Suggestions thrown out because the catalogue already has them. */
  dropped: string[];
}
