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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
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
    await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
  }, []);

  const createAccount = useCallback(async (email: string, password: string) => {
    await createUserWithEmailAndPassword(getFirebaseAuth(), email, password);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider());
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(getFirebaseAuth());
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    ready,
    configured: missingFirebaseConfig.length === 0,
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
