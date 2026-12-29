import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const applyUserAppearance = useCallback((u) => {
    const accent = u?.appearancePrefs?.accentColor;
    if (accent && accent !== '#6C63FF') {
      document.documentElement.style.setProperty('--primary', accent);
    } else {
      document.documentElement.style.removeProperty('--primary');
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('squadup_token');
    if (!token) {
      setUser(null);
      setIsAuthenticated(false);
      return null;
    }
    try {
      const res = await api.get('/auth/me');
      const loadedUser = res.data;
      setUser(loadedUser);
      setIsAuthenticated(true);
      applyUserAppearance(loadedUser);
      return loadedUser;
    } catch {
      localStorage.removeItem('squadup_token');
      setUser(null);
      setIsAuthenticated(false);
      return null;
    }
  }, [applyUserAppearance]);

  useEffect(() => {
    refreshUser().finally(() => setLoading(false));
  }, [refreshUser]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('squadup_token', res.token);
    setUser(res.user);
    setIsAuthenticated(true);
    applyUserAppearance(res.user);
    return res;
  };

  const loginDemo = async () => {
    const res = await api.post('/auth/demo');
    localStorage.setItem('squadup_token', res.token);
    setUser(res.user);
    setIsAuthenticated(true);
    applyUserAppearance(res.user);
    return res;
  };

  const register = async (name, email, password) => {
    const res = await api.post('/auth/register', { name, email, password });
    localStorage.setItem('squadup_token', res.token);
    setUser(res.user);
    setIsAuthenticated(true);
    applyUserAppearance(res.user);
    return res;
  };

  const forgotPassword = async (email) => {
    return await api.post('/auth/forgot-password', { email });
  };

  const updatePassword = async (currentPassword, newPassword) => {
    return await api.put('/auth/password', { currentPassword, newPassword });
  };

  const deleteAccount = async () => {
    await api.delete('/auth/account');
    localStorage.removeItem('squadup_token');
    setUser(null);
    setIsAuthenticated(false);
  };

  const logout = () => {
    setUser(null);
    setIsAuthenticated(false);
    localStorage.removeItem('squadup_token');
    localStorage.removeItem('squadup_onboarding');
  };

  const updateUser = async (updates) => {
    const res = await api.put('/users/me', updates);
    const updated = res.data;
    setUser(updated);
    applyUserAppearance(updated);
    return updated;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated,
        login,
        loginDemo,
        register,
        forgotPassword,
        updatePassword,
        deleteAccount,
        logout,
        updateUser,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
