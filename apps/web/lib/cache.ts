/** The saved query cache. localStorage can throw (private mode, quota), so every access is guarded. */
export const CACHE_KEY = "brewmance-cache";
export const CACHE_USER_KEY = "brewmance-cache-user";

export const storage = {
  getItem: (k: string) => {
    try {
      return window.localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem: (k: string, v: string) => {
    try {
      window.localStorage.setItem(k, v);
    } catch {}
  },
  removeItem: (k: string) => {
    try {
      window.localStorage.removeItem(k);
    } catch {}
  },
};
