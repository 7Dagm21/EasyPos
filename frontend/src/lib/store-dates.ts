/** Days as "YYYY-MM-DD", in the same timezone as the server's TIME_ZONE. */
const STORE_TIME_ZONE = "Africa/Addis_Ababa";

const DAY = 24 * 60 * 60 * 1000;

export function storeToday(): string {
  // Canada writes dates as YYYY-MM-DD.
  return new Date().toLocaleDateString("en-CA", { timeZone: STORE_TIME_ZONE });
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
}

/** How many days a range has, with its first and last day. */
export function countDays(first: string, last: string): number {
  return (Date.parse(last) - Date.parse(first)) / DAY + 1;
}
