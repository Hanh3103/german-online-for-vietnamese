import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { setApiTokenProvider } from '../lib/api';
import { getFirebaseAuth, missingFirebaseConfig } from '../lib/firebaseClient';

interface AuthContextValue {
  user: User | null;
  ready: boolean;
  configured: boolean;
  authError: string | null;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  createAccount: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const authDisabled = import.meta.env.VITE_AUTH_DISABLED === 'true';

/**
 * DEV ONLY. When VITE_AUTH_DISABLED=true the learner auth gate is skipped and
 * the UI runs as a fixed local user. The backend must also run with
 * USER_AUTH_DISABLED=true so authenticated API routes accept the dev token.
 */
const devUser = {
  uid: 'dev-user',
  displayName: 'Dev User',
  email: 'dev@local',
  emailVerified: true,
  isAnonymous: false,
  getIdToken: async () => 'dev-auth-disabled',
} as unknown as User;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (authDisabled) {
      setApiTokenProvider(async () => 'dev-auth-disabled');
      setUser(devUser);
      setAuthError(null);
      setReady(true);
      return;
    }

    if (missingFirebaseConfig.length) {
      setAuthError(`Configure Firebase frontend values: ${missingFirebaseConfig.join(', ')}`);
      setReady(true);
      return;
    }

    try {
      const auth = getFirebaseAuth();
      setApiTokenProvider(async () => auth.currentUser ? auth.currentUser.getIdToken() : null);
      return onAuthStateChanged(
        auth,
        (nextUser) => {
          setUser(nextUser);
          setAuthError(null);
          setReady(true);
        },
        (error) => {
          setAuthError(error.message);
          setReady(true);
        }
      );
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Firebase authentication could not initialize.');
      setReady(true);
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (authDisabled) return;
    await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
  }, []);

  const createAccount = useCallback(async (email: string, password: string) => {
    if (authDisabled) return;
    await createUserWithEmailAndPassword(getFirebaseAuth(), email, password);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (authDisabled) return;
    await signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider());
  }, []);

  const signOut = useCallback(async () => {
    if (authDisabled) {
      setUser(devUser);
      return;
    }
    await firebaseSignOut(getFirebaseAuth());
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    ready,
    configured: authDisabled || missingFirebaseConfig.length === 0,
    authError,
    signInWithEmail,
    createAccount,
    signInWithGoogle,
    signOut,
  }), [user, ready, authError, signInWithEmail, createAccount, signInWithGoogle, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
