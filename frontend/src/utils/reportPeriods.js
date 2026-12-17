const localStartOfDay = (date) => {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  return start;
};

const localEndOfDay = (date) => {
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return end;
};

export const getReportDateRange = (range, now = new Date(), timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC") => {
  if (range === "today") {
    return {
      from: localStartOfDay(now).toISOString(),
      to: localEndOfDay(now).toISOString(),
      timeZone,
    };
  }

  if (range === "month") {
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return {
      from: localStartOfDay(firstDay).toISOString(),
      to: localEndOfDay(lastDay).toISOString(),
      timeZone,
    };
  }

  return { timeZone };
};

export const formatReportPeriod = (value, period, dateFormat = "MMM D, YYYY") => {
  const key = String(value ?? "");
  if (period === "month") {
    const match = /^(\d{4})-(\d{2})$/.exec(key);
    if (!match) return key;
    const [, year, month] = match;
    const monthNumber = Number(month);
    if (monthNumber < 1 || monthNumber > 12) return key;
    if (dateFormat === "DD/MM/YYYY") return `${month}/${year}`;
    if (dateFormat === "YYYY-MM-DD") return `${year}-${month}`;
    return new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" })
      .format(new Date(Date.UTC(Number(year), monthNumber - 1, 1)));
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return key;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (date.getUTCFullYear() !== Number(year) || date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) return key;
  if (dateFormat === "DD/MM/YYYY") return `${day}/${month}/${year}`;
  if (dateFormat === "YYYY-MM-DD") return key;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(date);
};