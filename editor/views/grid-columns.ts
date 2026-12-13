type Size = { width: number; height: number };

/**
 * The number of columns that leaves the most room around the tiles: wide tiles go below each other, tall
 * ones next to each other. `undefined` when they don't all fit, whatever the number.
 */
export function findColumns(tiles: Size[], area: Size, gap: number): number | undefined {
  const width = Math.max(...tiles.map((tile) => tile.width));
  const height = Math.max(...tiles.map((tile) => tile.height));
  let best: { columns: number; room: number } | undefined;
  for (let columns = 1; columns <= tiles.length; columns++) {
    const rows = Math.ceil(tiles.length / columns);
    const room = Math.min(
      ((area.width + gap) / columns - gap) / width,
      ((area.height + gap) / rows - gap) / height,
    );
    if (room >= 1 && room > (best?.room ?? 0)) best = { columns, room };
  }
  return best?.columns;
}
