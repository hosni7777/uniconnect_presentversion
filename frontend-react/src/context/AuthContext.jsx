import { createContext, useContext, useState, useCallback } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token,      setToken]      = useState(() => localStorage.getItem('token'));
  const [role,       setRole]       = useState(() => localStorage.getItem('role'));
  const [isVerified, setIsVerified] = useState(null); // null=unknown, true, false

  const checkVerified = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      const v = res.data.is_verified;
      setIsVerified(v);
      return v;
    } catch {
      setIsVerified(false);
      return false;
    }
  }, []);

  function login(accessToken, userRole) {
    localStorage.setItem('token', accessToken);
    localStorage.setItem('role', userRole);
    setToken(accessToken);
    setRole(userRole);
    setIsVerified(null);
  }

  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    setToken(null);
    setRole(null);
    setIsVerified(null);
  }

  return (
    <AuthContext.Provider value={{ token, role, isVerified, login, logout, checkVerified }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
