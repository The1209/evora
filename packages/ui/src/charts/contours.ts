/** Courbes de niveau d'un relief synthétique, tracées par « marching squares ». */
function elevation(x: number, y: number, seed: number): number {
  let value = 0;
  for (let octave = 1; octave <= 4; octave += 1) {
    const k = octave * 1.7;
    value +=
      Math.sin(x * k * 2.1 + seed * octave * 1.3 + Math.cos(y * k * 1.6 + seed)) *
      Math.cos(y * k * 1.9 - seed * octave * 0.7) *
      (1 / octave ** 1.25);
  }
  return value;
}

export function contourPaths(options: {
  width: number;
  height: number;
  cell: number;
  levels: number;
  seed: number;
}): string[] {
  const { width, height, cell, levels, seed } = options;
  const columns = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const grid = Array.from({ length: rows + 1 }, (_, row) =>
    Array.from({ length: columns + 1 }, (_, column) =>
      elevation((column * cell) / 620, (row * cell) / 620, seed),
    ),
  );
  return Array.from({ length: levels }, (_, index) => {
    const level = -1.4 + (2.8 * (index + 0.5)) / levels;
    let path = '';
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const corners = [
          [column, row],
          [column + 1, row],
          [column + 1, row + 1],
          [column, row + 1],
        ] as const;
        const crossings: string[] = [];
        for (let edge = 0; edge < 4; edge += 1) {
          const [ax, ay] = corners[edge]!;
          const [bx, by] = corners[(edge + 1) % 4]!;
          const a = grid[ay]![ax]!;
          const b = grid[by]![bx]!;
          if (a > level === b > level) continue;
          const t = (level - a) / (b - a);
          crossings.push(
            `${((ax + (bx - ax) * t) * cell).toFixed(1)} ${((ay + (by - ay) * t) * cell).toFixed(1)}`,
          );
        }
        for (let i = 0; i + 1 < crossings.length; i += 2)
          path += `M${crossings[i]}L${crossings[i + 1]}`;
      }
    }
    return path;
  });
}
