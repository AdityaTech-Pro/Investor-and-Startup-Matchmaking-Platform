import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const getDefaultRouteForUser = (user) => {
  if (!user) return '/login';
  if (user.role === 'admin') return '/admin';
  if (user.role === 'startup') {
    return user.hasFilledForm ? '/startup-dashboard' : '/startup-form';
  }
  if (user.role === 'investor') {
    return user.hasFilledForm ? '/investor-dashboard' : '/investor-form';
  }
  return '/login';
};
