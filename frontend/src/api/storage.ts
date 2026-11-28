/**
 * localStorage that never throws. Private windows and blocked site data can make it fail,
 * so every read and write falls back to memory for this tab.
 */
const memory = new Map<string, string>()

export const storage = {
  get(key: string): string | null {
    try {
      return window.localStorage.getItem(key)
    } catch {
      return memory.get(key) ?? null
    }
  },
  set(key: string, value: string) {
    memory.set(key, value)
    try {
      window.localStorage.setItem(key, value)
    } catch {
      /* kept in memory only */
    }
  },
  remove(key: string) {
    memory.delete(key)
    try {
      window.localStorage.removeItem(key)
    } catch {
      /* nothing to remove */
    }
  },
}

const TOKEN_KEY = 'ledger.token'
export const token = {
  get: () => storage.get(TOKEN_KEY),
  set: (value: string) => storage.set(TOKEN_KEY, value),
  clear: () => storage.remove(TOKEN_KEY),
}
