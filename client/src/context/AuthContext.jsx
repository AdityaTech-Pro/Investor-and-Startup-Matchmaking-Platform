import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import api from '../api/axios';
import { AuthContext } from './authContextValue';

axios.defaults.withCredentials = true;
const initialToken = localStorage.getItem('authToken');
if (initialToken) {
  axios.defaults.headers.common.Authorization = `Bearer ${initialToken}`;
}

const normalizeUser = (userData) => {
  if (!userData) return null;
  return {
    ...userData,
    name: userData.fullName || userData.name || '',
  };
};

const readStoredUser = () => {
  try {
    const raw = localStorage.getItem('currentUser');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => readStoredUser());
  const [loading, setLoading] = useState(() =>
    Boolean(localStorage.getItem('authToken') || localStorage.getItem('currentUser'))
  );

  const persistSession = useCallback((userData, token) => {
    const normalized = normalizeUser(userData);
    if (normalized) {
      localStorage.setItem('currentUser', JSON.stringify(normalized));
    }
    if (token) {
      localStorage.setItem('authToken', token);
      axios.defaults.headers.common.Authorization = `Bearer ${token}`;
    }
    setUser(normalized);
    return normalized;
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem('currentUser');
    localStorage.removeItem('authToken');
    localStorage.removeItem('investorProfile');
    delete axios.defaults.headers.common.Authorization;
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const { data } = await api.get('/auth/me');
    return persistSession(data.user);
  }, [persistSession]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);

    const hasSessionHint = Boolean(
      localStorage.getItem('authToken') || localStorage.getItem('currentUser')
    );

    if (!hasSessionHint) {
      setLoading(false);
      return () => {
        window.removeEventListener('auth:unauthorized', handleUnauthorized);
      };
    }

    let active = true;
    api
      .get('/auth/me')
      .then(({ data }) => {
        if (active && data?.user) {
          persistSession(data.user);
        }
      })
      .catch((err) => {
        if (!active) return;
        const status = err.response?.status;
        if (status === 401 || status === 403) {
          clearSession();
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
    };
  }, [clearSession, persistSession]);

  const register = useCallback(
    async ({ fullName, email, password, role }) => {
      const { data } = await api.post('/auth/register', {
        fullName,
        email,
        password,
        role,
      });
      const savedUser = persistSession(data.user, data.token);
      return { ...data, user: savedUser };
    },
    [persistSession]
  );

  const login = useCallback(
    async ({ email, password }) => {
      const { data } = await api.post('/auth/login', { email, password });
      const savedUser = persistSession(data.user, data.token);
      return { ...data, user: savedUser };
    },
    [persistSession]
  );

  const googleLogin = useCallback(
    async (credential) => {
      const { data } = await api.post('/auth/google', { token: credential });
      const savedUser = persistSession(data.user, data.token);
      return { ...data, user: savedUser };
    },
    [persistSession]
  );

  const updateRole = useCallback(
    async (role) => {
      const { data } = await api.patch('/auth/role', { role });
      const savedUser = persistSession(data.user, data.token);
      return { ...data, user: savedUser };
    },
    [persistSession]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local session even if server request fails
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const updateLocalUser = useCallback(
    (partial) => {
      setUser((prev) => {
        const next = normalizeUser({ ...(prev || {}), ...partial });
        localStorage.setItem('currentUser', JSON.stringify(next));
        return next;
      });
    },
    []
  );

  const value = {
    user,
    loading,
    isAuthenticated: Boolean(user),
    register,
    login,
    googleLogin,
    updateRole,
    logout,
    refreshUser,
    updateLocalUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
