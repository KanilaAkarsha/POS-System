import { createContext, useContext, useEffect, useState } from "react";
import api from "../api/axios.js";
import { useAuth } from "./AuthContext.jsx";

const defaults = {
  currencyCode: "LKR", currencySymbol: "Rs.", dateFormat: "MMM D, YYYY", timeFormat: "12",
  taxRate: 0, defaultDiscount: 0, allowDiscounts: true, paymentMethods: ["cash", "card", "other"],
};
const ShopSettingsContext = createContext({ settings: defaults, setSettings: () => {} });

export function ShopSettingsProvider({ children }) {
  const { user } = useAuth();
  const [settings, setSettings] = useState(defaults);
  useEffect(() => {
    if (!user) return;
    let active = true;
    api.get("/shop-settings").then(({ data }) => {
      if (active) setSettings((current) => ({ ...current, ...data, paymentMethods: data.paymentMethods?.length ? data.paymentMethods : current.paymentMethods }));
    }).catch(() => {});
    return () => { active = false; };
  }, [user?._id]);
  return <ShopSettingsContext.Provider value={{ settings, setSettings }}>{children}</ShopSettingsContext.Provider>;
}

export const useShopSettings = () => useContext(ShopSettingsContext);

export const formatMoney = (value, settings = defaults) => `${settings.currencySymbol || "Rs."} ${Number(value || 0).toFixed(2)}`;

export function formatShopDate(value, settings = defaults) {
  const date = value instanceof Date ? value : new Date(value);
  if (settings.dateFormat === "DD/MM/YYYY") return date.toLocaleDateString("en-GB");
  if (settings.dateFormat === "YYYY-MM-DD") return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatShopTime(value, settings = defaults) {
  const date = value instanceof Date ? value : new Date(value);
  return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: settings.timeFormat !== "24" });
}
