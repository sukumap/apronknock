export const readToken = async () => { try { return localStorage.getItem('session') } catch { return null } }
export const saveToken = async (t: string | null) => {
  try { if (t) localStorage.setItem('session', t); else localStorage.removeItem('session') } catch { /* private browsing: stay signed in until the tab closes */ }
}
