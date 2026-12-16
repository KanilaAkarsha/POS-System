function asDate(value) {
  return value instanceof Date ? value : new Date(value);
}

export function formatShopDate(value, settings = {}) {
  const date = asDate(value);
  if (Number.isNaN(date.getTime())) return "—";

  if (settings.dateFormat === "DD/MM/YYYY") {
    return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
  }
  if (settings.dateFormat === "YYYY-MM-DD") {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatShopTime(value, settings = {}) {
  const date = asDate(value);
  if (Number.isNaN(date.getTime())) return "—";

  const minutes = String(date.getMinutes()).padStart(2, "0");
  if (settings.timeFormat === "24") {
    return `${String(date.getHours()).padStart(2, "0")}:${minutes}`;
  }

  const hour = date.getHours();
  return `${String(hour % 12 || 12).padStart(2, "0")}:${minutes} ${hour < 12 ? "AM" : "PM"}`;
}