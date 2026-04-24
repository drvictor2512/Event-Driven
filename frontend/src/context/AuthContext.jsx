import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

// ── Helpers (synchronous read from localStorage) ─────────────────
function loadToken()  { return localStorage.getItem('token') || null; }
function loadUser()   {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function AuthProvider({ children }) {
  // Lazy initialisers run synchronously on first render — no flicker
  const [token, setToken] = useState(loadToken);
  const [user,  setUser]  = useState(loadUser);

  const login = (userData, jwtToken) => {
    setUser(userData);
    setToken(jwtToken);
    localStorage.setItem('token', jwtToken);
    localStorage.setItem('user', JSON.stringify(userData));
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, isLoggedIn: !!token }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
