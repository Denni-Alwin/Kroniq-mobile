import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_SERVER_URL } from '@/constants';

const KEYS = {
  TOKEN: 'kroniq_token',
  USER: 'kroniq_user',
  TENANT: 'kroniq_tenant',
  SERVER_URL: 'kroniq_server_url',
};

export const Storage = {
  // Token
  async getToken(): Promise<string | null> {
    return AsyncStorage.getItem(KEYS.TOKEN);
  },
  async setToken(token: string): Promise<void> {
    await AsyncStorage.setItem(KEYS.TOKEN, token);
  },
  async clearToken(): Promise<void> {
    await AsyncStorage.removeItem(KEYS.TOKEN);
  },

  // User
  async getUser(): Promise<Record<string, unknown> | null> {
    const raw = await AsyncStorage.getItem(KEYS.USER);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },
  async setUser(user: Record<string, unknown>): Promise<void> {
    await AsyncStorage.setItem(KEYS.USER, JSON.stringify(user));
  },

  // Tenant
  async getTenant(): Promise<Record<string, unknown> | null> {
    const raw = await AsyncStorage.getItem(KEYS.TENANT);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },
  async setTenant(tenant: Record<string, unknown>): Promise<void> {
    await AsyncStorage.setItem(KEYS.TENANT, JSON.stringify(tenant));
  },

  // Server URL
  async getServerUrl(): Promise<string> {
    const url = await AsyncStorage.getItem(KEYS.SERVER_URL);
    return url ?? DEFAULT_SERVER_URL;
  },
  async setServerUrl(url: string): Promise<void> {
    await AsyncStorage.setItem(KEYS.SERVER_URL, url);
  },

  // Clear all
  async clearAll(): Promise<void> {
    await AsyncStorage.multiRemove([
      KEYS.TOKEN,
      KEYS.USER,
      KEYS.TENANT,
      KEYS.SERVER_URL,
    ]);
  },
};
