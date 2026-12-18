import { create } from 'zustand';
import { api } from '../services/api.js';
import { ensureUserKeyPair } from '../services/e2eeCrypto.js';
import { disconnectSocket } from '../services/socket.js';

export const useAuthStore = create((set, get) => ({
  user: null,
  loading: true,
  error: null,

  fetchMe: async () => {
    try {
      set({ loading: true });
      const { data } = await api.get('/auth/me');
      let userObj = data.user;
      try {
        const keys = await ensureUserKeyPair(userObj);
        if (keys?.publicKeyJwk) {
          userObj = { ...userObj, publicKey: keys.publicKeyJwk };
        }
      } catch {
        // ignore Web Crypto failure in unsupported contexts
      }
      set({ user: userObj, loading: false, error: null });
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
    return get().user || data.user;
  },

  loginWithGoogle: async (credential, role = 'tenant') => {
    const { data } = await api.post('/auth/google', { credential, role });
    if (data.token) localStorage.setItem('smartpg_token', data.token);
    set({ user: data.user, error: null });
    await get().fetchMe();
    return get().user || data.user;
  },

  register: async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    if (data.token) localStorage.setItem('smartpg_token', data.token);
    let userObj = data.user;
    try {
      const keys = await ensureUserKeyPair(userObj);
      if (keys?.publicKeyJwk) {
        userObj = { ...userObj, publicKey: keys.publicKeyJwk };
      }
    } catch {
      // ignore
    }
    set({ user: userObj, error: null });
    return userObj;
  },

  sendVerificationOtp: async () => {
    const { data } = await api.post('/auth/send-verification-otp');
    return data;
  },

  verifyEmail: async (otp) => {
    const { data } = await api.post('/auth/verify-email', { otp });
    if (data.user) {
      set((state) => ({
        user: state.user ? { ...state.user, ...data.user } : data.user,
      }));
    }
    return data;
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    disconnectSocket();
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
