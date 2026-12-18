import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "",
  withCredentials: true,
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || "";
    const isPublicAuthRequest = /\/api\/auth\/(login|register|forgot-password|reset-password)/.test(requestUrl);
    if (error.response?.status === 401 && !isPublicAuthRequest && window.location.pathname !== "/login") {
      window.location.assign("/login?reason=session-expired");
    }
    return Promise.reject(error);
  }
);

export default api;
