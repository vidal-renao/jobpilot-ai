export interface FollowUp {
  id: string;
  job_id: string;
  status: string;
  follow_up_date: string | null;
}

/** Dates are calendar dates, compared in the account timezone without UTC shifts. */
export function calendarDate(now: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => parts.find(item => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function followUpReminders<T extends FollowUp>(applications: T[], today: string) {
  return applications
    .filter(item => item.follow_up_date && ["preparing", "applied", "interview"].includes(item.status))
    .map(item => ({ ...item, date: item.follow_up_date!, timing: item.follow_up_date! < today ? "overdue" : item.follow_up_date === today ? "today" : "upcoming" }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}
