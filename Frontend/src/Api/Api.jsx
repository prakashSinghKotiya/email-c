import axios from "axios";

const isLocalhost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1");

const BASE_URL = isLocalhost
  ? import.meta.env.VITE_API_URL || "http://localhost:4000"
  : "/api";

export const apiInstance = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
});

apiInstance.interceptors.response.use(
  (res) => res,
  (err) => {
    const message =
      err?.response?.data?.error ||
      err?.response?.data?.message ||
      err?.message ||
      "API request failed";
    const error = new Error(message);
    error.status = err?.response?.status;
    return Promise.reject(error);
  }
);

// Auth
export async function loginRequest({ email, password }) {
  const { data } = await apiInstance.post("/auth/login", { email, password });
  return data;
}

export async function logoutRequest() {
  const { data } = await apiInstance.post("/auth/logout");
  return data;
}

export async function getMeRequest() {
  const { data } = await apiInstance.get("/auth/me");
  return data;
}

// Resume
export async function uploadResumeRequest(file) {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await apiInstance.post("/resume", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function getMyResumeRequest() {
  const { data } = await apiInstance.get("/resume/me");
  return data;
}

// Matches
export async function getMatchesRequest(limit = 50) {
  const { data } = await apiInstance.get("/matches", { params: { limit } });
  return data;
}

// Emails
export async function createDraftsRequest(contactIds) {
  const { data } = await apiInstance.post("/emails/drafts", { contactIds });
  return data;
}

export async function updateDraftRequest(id, payload) {
  const { data } = await apiInstance.patch(`/emails/${id}`, payload);
  return data;
}

export async function sendEmailsRequest(emailIds) {
  const { data } = await apiInstance.post("/emails/send", { emailIds });
  return data;
}

export async function listEmailsRequest(status = "") {
  const params = status ? { status } : {};
  const { data } = await apiInstance.get("/emails", { params });
  return data;
}

export async function markEmailRepliedRequest(id) {
  const { data } = await apiInstance.patch(`/emails/${id}/status`, {
    status: "REPLIED",
  });
  return data;
}

// Admin Contacts
export async function listContactsRequest({ page = 1, limit = 20, q = "" } = {}) {
  const { data } = await apiInstance.get("/admin/contacts", {
    params: { page, limit, q },
  });
  return data;
}

export async function createContactRequest(contact) {
  const { data } = await apiInstance.post("/admin/contacts/create", contact);
  return data;
}

export async function uploadContactsFileRequest(file) {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await apiInstance.post("/admin/contacts/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function deleteContactRequest(id) {
  const { data } = await apiInstance.delete(`/admin/contacts/${id}`);
  return data;
}
