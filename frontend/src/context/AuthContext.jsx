import { createContext, useContext, useState, useEffect } from "react";
import api from "../api/axios.js";

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("pos_token") || sessionStorage.getItem("pos_token");
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get("/auth/me")
      .then((res) => setUser(res.data))
      .catch(() => {
        localStorage.removeItem("pos_token");
        sessionStorage.removeItem("pos_token");
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password, remember = true) => {
    const res = await api.post("/auth/login", { email, password });
    (remember ? localStorage : sessionStorage).setItem("pos_token", res.data.token);
    (remember ? sessionStorage : localStorage).removeItem("pos_token");
    setUser(res.data);
    return res.data;
  };

  const loginWithPin = async (employeeId, pin, remember = true) => {
    const res = await api.post("/auth/login", { employeeId, pin });
    (remember ? localStorage : sessionStorage).setItem("pos_token", res.data.token);
    (remember ? sessionStorage : localStorage).removeItem("pos_token");
    setUser(res.data);
    return res.data;
  };

  const register = async (payload) => {
    const res = await api.post("/auth/register", payload);
    localStorage.setItem("pos_token", res.data.token);
    sessionStorage.removeItem("pos_token");
    setUser(res.data);
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem("pos_token");
    sessionStorage.removeItem("pos_token");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, loginWithPin, register, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
