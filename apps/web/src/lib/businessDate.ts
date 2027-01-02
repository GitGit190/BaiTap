const DAY_MS = 86_400_000;
const businessDay = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Ho_Chi_Minh",
});

/** The `YYYY-MM-DD` day of an instant in the business time zone. */
export const businessDate = (at: string | Date = new Date()) =>
  businessDay.format(new Date(at));

/** Calendar days from one `YYYY-MM-DD` date to another. */
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
