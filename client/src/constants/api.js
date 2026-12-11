export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:6001';

const TOKEN_KEY = 'adminToken';
const USER_KEY = 'adminUser';

// fetch() for staff/admin endpoints: attaches the stored JWT and, if the server
// rejects it (expired / invalid), clears the session and returns to the home page.
export async function authFetch(url, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(url, { ...options, headers });

  if (res.status === 401 && token) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    window.location.assign('/');
  }
  return res;
}
