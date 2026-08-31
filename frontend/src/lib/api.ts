import axios from "axios";

export const apiBase = import.meta.env.VITE_API_BASE !== undefined ? import.meta.env.VITE_API_BASE : "http://localhost:5000";

export const api = axios.create({
  baseURL: apiBase,
  timeout: 15000,
});

export function attachAuth(token?: string | null) {
  if (token)
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  else delete api.defaults.headers.common.Authorization;
}
