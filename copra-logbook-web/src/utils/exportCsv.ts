/**
 * Export an array of objects as a CSV file and trigger a browser download.
 */
export function exportToCsv<T extends object>(
  filename: string,
  rows: T[],
  columns: { key: keyof T & string; header: string; format?: (val: unknown) => string }[],
) {
  if (rows.length === 0) return;

  const header = columns.map((c) => `"${c.header}"`).join(',');
  const body = rows.map((row) =>
    columns
      .map((c) => {
        const raw = (row as Record<string, unknown>)[c.key];
        const val = c.format ? c.format(raw) : String(raw ?? '');
        // Escape double quotes
        return `"${val.replace(/"/g, '""')}"`;
      })
      .join(','),
  );

  const csv = [header, ...body].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
