/**
 * Per-school grid sizes for news lists (client-safe). Becomes part of the section
 * registry later (PLAN §7.4); for now: home "latest news" and the news archive.
 */
export type GridCols = 2 | 3 | 4;
export type GridSize = { cols: GridCols; rows: number };
export type SiteLayout = { homeNews: GridSize; newsArchive: GridSize };

export const LAYOUT_DEFAULTS: SiteLayout = {
  homeNews: { cols: 4, rows: 2 },
  newsArchive: { cols: 4, rows: 4 },
};

export const COL_OPTIONS: GridCols[] = [2, 3, 4];
export const ROW_OPTIONS = { homeNews: [1, 2, 3, 4], newsArchive: [2, 3, 4, 5, 6] } as const;

function grid(v: unknown, def: GridSize, rows: readonly number[]): GridSize {
  const o = (v ?? {}) as Partial<GridSize>;
  const cols = COL_OPTIONS.includes(o.cols as GridCols) ? (o.cols as GridCols) : def.cols;
  const r = rows.includes(Number(o.rows)) ? Number(o.rows) : def.rows;
  return { cols, rows: r };
}

export function normalizeLayout(v: unknown): SiteLayout {
  const o = (v ?? {}) as Partial<Record<keyof SiteLayout, unknown>>;
  return {
    homeNews: grid(o.homeNews, LAYOUT_DEFAULTS.homeNews, ROW_OPTIONS.homeNews),
    newsArchive: grid(o.newsArchive, LAYOUT_DEFAULTS.newsArchive, ROW_OPTIONS.newsArchive),
  };
}

/** Static class strings (Tailwind must see them literally). Phones: 1 column, tablets: 2. */
export const GRID_CLASS: Record<GridCols, string> = {
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
};

export const pageSize = (g: GridSize) => g.cols * g.rows;
