import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import api from "../api/axios.js";
import { createShopSettingsSync } from "../utils/shopSettingsSync.js";
import { useAuth } from "./AuthContext.jsx";
export { formatShopDate, formatShopTime } from "../utils/dateTime.js";

const defaults = {
  currencyCode: "LKR", currencySymbol: "Rs.", dateFormat: "MMM D, YYYY", timeFormat: "12",
  taxRate: 0, defaultDiscount: 0, allowDiscounts: true, paymentMethods: ["cash", "card", "other"],
  printReceipt: true, autoPrint: false, receiptTemplate: "modern",
};
const ShopSettingsContext = createContext({ settings: defaults, setSettings: () => {}, applySavedSettings: () => {} });

export function ShopSettingsProvider({ children }) {
  const { user } = useAuth();
  const [settings, setSettings] = useState(defaults);
  const syncRef = useRef(null);
  const applySavedSettings = useCallback((update) => {
    syncRef.current?.markSaved();
    setSettings(update);
  }, []);

  useEffect(() => {
    setSettings(defaults);
    if (!user) return undefined;

    const sync = createShopSettingsSync({
      fetchSettings: async () => (await api.get("/shop-settings")).data,
      onSettings: (data) => setSettings((current) => ({
        ...current,
        ...data,
        paymentMethods: data.paymentMethods?.length ? data.paymentMethods : current.paymentMethods,
      })),
    });
    syncRef.current = sync;
    sync.start();

    return () => {
      sync.stop();
      if (syncRef.current === sync) syncRef.current = null;
    };
  }, [user?._id]);

  return <ShopSettingsContext.Provider value={{ settings, setSettings, applySavedSettings }}>{children}</ShopSettingsContext.Provider>;
}

export const useShopSettings = () => useContext(ShopSettingsContext);

export const formatMoney = (value, settings = defaults) => `${settings.currencySymbol || "Rs."} ${Number(value || 0).toFixed(2)}`;
