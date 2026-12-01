'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from 'firebase/auth';
import { auth, isConfigured } from './firebase';

export interface AdminUser {
  uid: string;
  email: string;
  name?: string;
}

interface AuthContextType {
  user: AdminUser | null;
  loading: boolean;
  login: (email: string, pass: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const SESSION_COOKIE_NAME = 'cms_session';

function setRoutingCookie(uid?: string) {
  if (typeof document === 'undefined') return;
  if (uid) {
    // UX middleware routing hint only — never trusted for API or database authorisation.
    document.cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(uid)}; path=/; max-age=86400; SameSite=Lax`;
  } else {
    document.cookie = `${SESSION_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
  }
}

async function hasAdminClaim(firebaseUser: FirebaseUser, forceRefresh = false): Promise<boolean> {
  try {
    const tokenResult = await firebaseUser.getIdTokenResult(forceRefresh);
    return tokenResult.claims?.admin === true;
  } catch {
    return false;
  }
}

export async function getAdminAuthHeaders(forceRefresh = false): Promise<Record<string, string>> {
  if (!auth) return {};
  try {
    if (typeof auth.authStateReady === 'function') {
      await auth.authStateReady();
    }
    if (!auth.currentUser) return {};
    const token = await auth.currentUser.getIdToken(forceRefresh);
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isConfigured && auth) {
      const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
        if (firebaseUser && firebaseUser.email) {
          const isAdmin = await hasAdminClaim(firebaseUser);
          if (isAdmin) {
            setUser({
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              name: firebaseUser.displayName || firebaseUser.email.split('@')[0],
            });
            setRoutingCookie(firebaseUser.uid);
          } else {
            setUser(null);
            setRoutingCookie(undefined);
            try {
              await firebaseSignOut(auth!);
            } catch {}
          }
        } else {
          setUser(null);
          setRoutingCookie(undefined);
        }
        setLoading(false);
      });

      return () => unsubscribe();
    } else {
      setUser(null);
      setRoutingCookie(undefined);
      setLoading(false);
    }
  }, []);

  const login = async (email: string, pass: string) => {
    setLoading(true);

    if (!isConfigured || !auth) {
      setLoading(false);
      throw new Error('Firebase Auth is not configured. Please check your environment variables.');
    }

    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), pass);
      if (cred.user && cred.user.email) {
        const isAdmin = await hasAdminClaim(cred.user, true);
        if (!isAdmin) {
          await firebaseSignOut(auth);
          setUser(null);
          setRoutingCookie(undefined);
          throw new Error(
            'This account does not have CMS admin privileges (missing admin custom claim).'
          );
        }

        setUser({
          uid: cred.user.uid,
          email: cred.user.email,
          name: cred.user.displayName || cred.user.email.split('@')[0],
        });
        setRoutingCookie(cred.user.uid);
        return;
      }
      throw new Error('Failed to sign in with Firebase Auth.');
    } catch (err: any) {
      const code = err.code || '';
      let message = 'Failed to sign in. Please check your credentials.';

      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        message = 'Invalid email address or password.';
      } else if (code === 'auth/too-many-requests') {
        message = 'Access temporarily disabled due to many failed login attempts. Try again later.';
      } else if (code === 'auth/invalid-email') {
        message = 'Please provide a valid email format.';
      } else if (err.message) {
        message = err.message;
      }

      throw new Error(message);
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    if (isConfigured && auth) {
      try {
        await firebaseSignOut(auth);
      } catch (error) {
        console.error('Sign out error:', error);
      }
    }

    setUser(null);
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('sign_today_cms_user');
      } catch {}
    }
    setRoutingCookie(undefined);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
