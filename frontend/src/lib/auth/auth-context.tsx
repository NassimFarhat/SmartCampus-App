'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { configureHttp } from '../api/http';
import { authApi } from '../api/services';
import { Session, User } from '../api/types';

const STORAGE_KEY = 'smartcampus.session';

interface AuthState {
  user: User | null;
  ready: boolean; // la session enregistrée a été relue (évite un aller-retour vers /login au chargement)
  signedOut: boolean; // déconnexion demandée : retour à /login sans page de retour
  login(email: string, password: string): Promise<User>;
  register(email: string, password: string, fullName: string): Promise<User>;
  logout(): void;
}

const AuthContext = createContext<AuthState | null>(null);

function readStored(): Session | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

function store(session: Session | null): void {
  try {
    if (session) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // navigation privée : la session reste en mémoire pour cet onglet
  }
}

/** Session du navigateur : jeton JWT et compte ; un 401 du backend (jeton expiré) déconnecte. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const tokenRef = useRef<string | null>(null);

  const apply = useCallback((next: Session | null) => {
    tokenRef.current = next?.accessToken ?? null;
    store(next);
    setSession(next);
  }, []);

  useEffect(() => {
    configureHttp(() => tokenRef.current, () => { if (tokenRef.current) apply(null); });
    const stored = readStored();
    tokenRef.current = stored?.accessToken ?? null;
    setSession(stored);
    setReady(true);
  }, [apply]);

  const value = useMemo<AuthState>(() => ({
    user: session?.user ?? null,
    ready,
    signedOut,
    async login(email, password) {
      const next = await authApi.login(email, password);
      setSignedOut(false);
      apply(next);
      return next.user;
    },
    async register(email, password, fullName) {
      const next = await authApi.register(email, password, fullName);
      setSignedOut(false);
      apply(next);
      return next.user;
    },
    logout: () => { setSignedOut(true); apply(null); },
  }), [session, ready, signedOut, apply]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans <AuthProvider>.');
  return ctx;
}

export function homeFor(user: User): string {
  return user.role === 'admin' ? '/admin' : '/chat';
}
