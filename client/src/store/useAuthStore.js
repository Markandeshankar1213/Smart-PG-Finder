import { create } from 'zustand';
import { api } from '../services/api.js';

export const useAuthStore = create((set, get) => ({
  user: null,
  loading: true,
  error: null,

  fetchMe: async () => {
    try {
      set({ loading: true });
      const { data } = await api.get('/auth/me');
      set({ user: data.user, loading: false, error: null });
    } catch {
      localStorage.removeItem('smartpg_token');
      set({ user: null, loading: false });
    }
  },

  login: async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    if (data.token) localStorage.setItem('smartpg_token', data.token);
    set({ user: data.user, error: null });
    await get().fetchMe();
    return data.user;
  },

  register: async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    if (data.token) localStorage.setItem('smartpg_token', data.token);
    set({ user: data.user, error: null });
    return data.user;
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    localStorage.removeItem('smartpg_token');
    set({ user: null });
  },

  updatePreferences: async (payload) => {
    const { data } = await api.put('/auth/preferences', payload);
    set({ user: data.user });
    return data.user;
  },

  toggleWishlist: async (propertyId) => {
    const { data } = await api.post(`/auth/wishlist/${propertyId}`);
    await get().fetchMe();
    return data.saved;
  },
}));
