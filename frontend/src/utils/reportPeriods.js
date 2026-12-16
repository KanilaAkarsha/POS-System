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