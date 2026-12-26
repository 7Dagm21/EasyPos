/** Save text as a CSV file on the user's device. */
export function downloadCsv(filename: string, csv: string): void {
  // Excel needs the byte order mark to read Amharic and other non-Latin text.
  const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
