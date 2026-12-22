export const PAGE_SIZE = 15;

export function paginate<T>(items: T[], size = PAGE_SIZE): T[][] {
  if (size <= 0) return [];
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    pages.push(items.slice(i, i + size));
  }
  return pages;
}

export interface ListingPath<T> {
  path: string;
  items: T[];
  page: number;
  totalPages: number;
}

export function buildListingPaths<T>(base: string, items: T[]): ListingPath<T>[] {
  if (items.length === 0) return [];
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const pages = paginate(items);
  return pages.map((pageItems, index) => {
    const page = index + 1;
    return {
      path: page === 1 ? normalizedBase : `${normalizedBase}page/${page}/`,
      items: pageItems,
      page,
      totalPages: pages.length,
    };
  });
}
