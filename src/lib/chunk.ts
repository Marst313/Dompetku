/** `[1,2,3,4,5]`, 2 → `[[1,2],[3,4],[5]]` (baris grid). */
export function chunk<T>(list: readonly T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < list.length; i += size) rows.push(list.slice(i, i + size));
  return rows;
}
