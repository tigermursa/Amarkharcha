// Helpers for <input type="date"> values ("YYYY-MM-DD").
//
// `new Date().toISOString().split("T")[0]` is NOT used for "today": it is the
// UTC date, which differs from the local calendar date near midnight.
// Building the value from local components keeps the displayed date stable
// in any timezone.
export function localDateInputValue(date: Date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// Convert a stored/API date value to a date-input value without timezone
// shifting. API dates arrive as ISO strings whose first 10 chars are the
// calendar date the server stored (it parses "YYYY-MM-DD" as UTC midnight),
// so slicing the string preserves that exact date everywhere.
export function toDateInputValue(value: string | Date): string {
  if (typeof value === "string") return value.slice(0, 10);
  return localDateInputValue(value);
}

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function parseDateParts(value: string | Date) {
  const input = toDateInputValue(value);
  const [year, month, day] = input.split("-").map(Number);
  return { year, month, day };
}

// "28 Sep 2026" — built from the YYYY-MM-DD parts directly, so the result
// never shifts a day across timezones (unlike Date + toLocaleDateString).
export function formatDateInputValue(value: string | Date): string {
  const { year, month, day } = parseDateParts(value);
  if (!month) return toDateInputValue(value);
  return `${String(day).padStart(2, "0")} ${MONTHS_SHORT[month - 1]} ${year}`;
}

// "October 2026" for a single-month range, "Sep – Oct 2026" across months
// in one year, "Dec 2026 – Jan 2027" across years.
export function monthYearLabel(
  start: string | Date,
  end: string | Date,
): string {
  const s = parseDateParts(start);
  const e = parseDateParts(end);
  if (!s.month || !e.month) return "";
  if (s.year === e.year && s.month === e.month)
    return `${MONTHS_LONG[s.month - 1]} ${s.year}`;
  if (s.year === e.year)
    return `${MONTHS_SHORT[s.month - 1]} – ${MONTHS_SHORT[e.month - 1]} ${s.year}`;
  return `${MONTHS_SHORT[s.month - 1]} ${s.year} – ${MONTHS_SHORT[e.month - 1]} ${e.year}`;
}
