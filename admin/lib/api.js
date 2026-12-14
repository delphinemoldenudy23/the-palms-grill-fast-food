import axios from "axios";
import { getApiUrl } from "./getApiUrl";

export function getAPIUrl() {
  return getApiUrl();
}

export function authHeaders() {
  if (typeof window === "undefined") return {};
  const token = localStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const authApi = axios.create({
  timeout: 180000, // 3 minutes timeout for image uploads
});

authApi.interceptors.request.use((config) => {
  config.baseURL = getApiUrl();
  
  // Don't set Content-Type for FormData - let axios handle it
  if (!(config.data instanceof FormData)) {
    config.headers["Content-Type"] = "application/json";
  }
  
  const headers = authHeaders();
  config.headers = { ...config.headers, ...headers };
  return config;
});
