export function downloadFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

type Cell = string | number | null;

/** CSV séparé par des points-virgules, avec BOM pour les tableurs francophones. */
export function toCsv(headers: string[], rows: Cell[][]): string {
  const escape = (cell: Cell) => {
    if (cell === null) return '';
    if (typeof cell === 'number') return String(Math.round(cell * 1000) / 1000).replace('.', ',');
    // Une cellule commençant par =, +, - ou @ serait exécutée comme une formule par un tableur.
    const safe = /^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell;
    return /[";\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  return `\uFEFF${[headers, ...rows].map((row) => row.map(escape).join(';')).join('\r\n')}\r\n`;
}
