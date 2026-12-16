import { createContext, useContext, useEffect, useState } from "react";
import api from "../api/axios.js";
import { useAuth } from "./AuthContext.jsx";
export { formatShopDate, formatShopTime } from "../utils/dateTime.js";

const defaults = {
  currencyCode: "LKR", currencySymbol: "Rs.", dateFormat: "MMM D, YYYY", timeFormat: "12",
  taxRate: 0, defaultDiscount: 0, allowDiscounts: true, paymentMethods: ["cash", "card", "other"],
  printReceipt: true, autoPrint: false, receiptTemplate: "modern",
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
