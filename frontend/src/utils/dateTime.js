function asDate(value) {
  return value instanceof Date ? value : new Date(value);
}

export function formatShopDate(value, settings = {}, timeZone) {
  const date = asDate(value);
  if (Number.isNaN(date.getTime())) return "—";

  return formatDateParts(date, settings.dateFormat, timeZone);
}

export function formatShopTime(value, settings = {}, timeZone) {
  const date = asDate(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: settings.timeFormat === "24" ? "h23" : "h12",
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
}

export function getBrowserTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
}

function formatDateParts(date, dateFormat, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      ...(timeZone ? { timeZone } : {}),
    })
      .formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map(({ type, value }) => [type, value])
  );

  if (dateFormat === "DD/MM/YYYY") return `${parts.day}/${parts.month}/${parts.year}`;
  if (dateFormat === "YYYY-MM-DD") return `${parts.year}-${parts.month}-${parts.day}`;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
}