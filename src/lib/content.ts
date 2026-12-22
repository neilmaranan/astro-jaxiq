export function postPath(id: string): string {
  return `/${id}/`;
}

export function categoryPath(slug: string, page?: number): string {
  return page && page > 1 ? `/${slug}/page/${page}/` : `/${slug}/`;
}

export function tagPath(slug: string, page?: number): string {
  return page && page > 1 ? `/tag/${slug}/page/${page}/` : `/tag/${slug}/`;
}
