import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from 'react';
import { useRouter } from 'expo-router';
import { Storage } from '@/lib/storage';
import { initApi } from '@/lib/api';

interface AuthUser {
  id?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  name?: string;
  [key: string]: unknown;
}

interface AuthTenant {
  id?: string;
  name?: string;
  business_name?: string;
  industry?: string;
  location?: string;
  [key: string]: unknown;
}

interface AuthContextValue {
  token: string | null;
  user: AuthUser | null;
  tenant: AuthTenant | null;
  loading: boolean;
  login: (token: string, user: AuthUser, tenant: AuthTenant) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  token: null,
  user: null,
  tenant: null,
  loading: true,
  login: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [tenant, setTenant] = useState<AuthTenant | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    async function loadAuth() {
      try {
        await initApi();
        const storedToken = await Storage.getToken();
        const storedUser = await Storage.getUser();
        const storedTenant = await Storage.getTenant();
        if (storedToken) {
          setToken(storedToken);
          setUser(storedUser as AuthUser | null);
          setTenant(storedTenant as AuthTenant | null);
        }
      } catch (err) {
        console.error('Failed to load auth:', err);
      } finally {
        setLoading(false);
      }
    }
    loadAuth();
  }, []);

  async function login(
    newToken: string,
    newUser: AuthUser,
    newTenant: AuthTenant
  ) {
    await Storage.setToken(newToken);
    await Storage.setUser(newUser as Record<string, unknown>);
    await Storage.setTenant(newTenant as Record<string, unknown>);
    setToken(newToken);
    setUser(newUser);
    setTenant(newTenant);
  }

  async function logout() {
    await Storage.clearAll();
    setToken(null);
    setUser(null);
    setTenant(null);
    router.replace('/(auth)/login');
  }

  return (
    <AuthContext.Provider value={{ token, user, tenant, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
