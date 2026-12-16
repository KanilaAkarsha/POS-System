const getParts = (date, options) => Object.fromEntries(
  new Intl.DateTimeFormat("en-US", options).formatToParts(date)
    .filter((part) => part.type !== "literal")
    .map(({ type, value }) => [type, value])
);

export const isValidReceiptTimeZone = (timeZone) => {
  if (!timeZone) return true;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
};

export const formatReceiptDateTime = (value, settings = {}, timeZone) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return { dateText: "—", timeText: "—" };

  const zone = timeZone ? { timeZone } : {};
  const dateParts = getParts(date, { year: "numeric", month: "2-digit", day: "2-digit", ...zone });
  const dateText = settings.dateFormat === "DD/MM/YYYY"
    ? `${dateParts.day}/${dateParts.month}/${dateParts.year}`
    : settings.dateFormat === "YYYY-MM-DD"
      ? `${dateParts.year}-${dateParts.month}-${dateParts.day}`
      : new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", ...zone }).format(date);
  const timeText = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: settings.timeFormat === "24" ? "h23" : "h12",
    ...zone,
  }).format(date);

  return { dateText, timeText };
};