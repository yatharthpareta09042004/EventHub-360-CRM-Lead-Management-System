import { create } from 'zustand';

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[];
  tenantId: string;
  companyId: string;
}

interface AuthState {
  token: string | null;
  refreshToken: string | null;
  user: User | null;
  isAuthenticated: boolean;
  login: (token: string, user: User, refreshToken?: string | null) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => {
  const savedToken = localStorage.getItem('eh_token');
  const savedRefreshToken = localStorage.getItem('eh_refresh_token');
  const savedUserStr = localStorage.getItem('eh_user');
  let savedUser: User | null = null;
  if (savedUserStr) {
    try {
      savedUser = JSON.parse(savedUserStr);
    } catch (_) {
      localStorage.removeItem('eh_user');
    }
  }

  return {
    token: savedToken,
    refreshToken: savedRefreshToken,
    user: savedUser,
    isAuthenticated: !!savedToken,
    login: (token, user, refreshToken = null) => {
      localStorage.setItem('eh_token', token);
      if (refreshToken) {
        localStorage.setItem('eh_refresh_token', refreshToken);
      }
      localStorage.setItem('eh_user', JSON.stringify(user));
      set({
        token,
        refreshToken: refreshToken ?? localStorage.getItem('eh_refresh_token'),
        user,
        isAuthenticated: true,
      });
    },
    logout: () => {
      localStorage.removeItem('eh_token');
      localStorage.removeItem('eh_refresh_token');
      localStorage.removeItem('eh_user');
      set({ token: null, refreshToken: null, user: null, isAuthenticated: false });
    },
  };
});
