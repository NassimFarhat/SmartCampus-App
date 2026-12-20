/** Une page de résultats : les listes ne renvoient jamais toute la table. */
export interface PageQuery {
  page: number;
  size: number;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export function pageOf<T>(items: T[], total: number, query: PageQuery): Page<T> {
  return { items, total, page: query.page, size: query.size };
}
