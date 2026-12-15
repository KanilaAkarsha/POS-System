import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL.replace(/\/$/, "")}/api`
  : "/api";

const api = axios.create({ baseURL });

// Product images are stored/served relative to the backend (e.g. "/uploads/products/x.jpg").
// When VITE_API_URL points at a different origin than the frontend, these need
// the same origin prefix; when using the dev proxy (VITE_API_URL unset), the
// relative path already works as-is.
export const resolveAssetUrl = (relativePath) => {
  if (!relativePath) return relativePath;
  if (!import.meta.env.VITE_API_URL) return relativePath;
  return `${import.meta.env.VITE_API_URL.replace(/\/$/, "")}${relativePath}`;
};

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("pos_token") || sessionStorage.getItem("pos_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;
