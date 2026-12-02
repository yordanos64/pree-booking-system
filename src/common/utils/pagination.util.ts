export function paginateCursor<T extends { id: string }>(
  items: T[],
  limit: number,
) {
  const hasNextPage = items.length > limit;


  const data = hasNextPage ? items.slice(0, limit) : items;


  const nextCursor = hasNextPage ? data[data.length - 1].id : null;

  return {
    data,
    meta: {
      limit,
      nextCursor,
      hasNextPage,
    },
  };
}
