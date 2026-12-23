// Tanggal YYYY-MM-DD dari waktu ISO, menurut zona waktu toko.
export function dateInTimeZone(dateTime, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(dateTime));
  const part = (type) => parts.find((item) => item.type === type).value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function todayInTimeZone(timeZone) {
  return dateInTimeZone(new Date(), timeZone);
}

// "2026-12-16T07:09:11+00:00" -> "14.09" pada zona waktu toko.
export function formatTime(isoDateTime, timeZone) {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(isoDateTime));
}

export function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

//Tanggal tanpa jam ditampilkan apa adanya, tanpa geser zona waktu.
const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDate(isoDate) {
  return dateFormatter.format(new Date(`${isoDate}T00:00:00Z`));
}

// "2026-12-01" -> "Desember 2026".
export function formatMonth(isoDate) {
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

// "2026-12-16T07:09:11+00:00" -> "16 Des 2026, 14.09" pada zona waktu toko.
export function formatDateTime(isoDateTime, timeZone) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(isoDateTime));
}
