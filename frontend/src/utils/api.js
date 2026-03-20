import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  timeout: 120000, // 2 min for large video uploads
});

// Restore token from storage on page load
const stored = JSON.parse(localStorage.getItem("deepvision-auth") || "{}");
if (stored?.state?.token) {
  api.defaults.headers.common["Authorization"] = `Bearer ${stored.state.token}`;
}

export default api;
