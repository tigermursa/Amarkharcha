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
