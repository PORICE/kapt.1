import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './config';

export type UserRole = 'organiser' | 'exhibitor' | 'partner' | 'super_admin';
export type VerificationStatus = 'pending' | 'verified' | 'rejected';

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  organisationName: string;
  verificationStatus: VerificationStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateContact {
  uid: string;
  email: string;
  phone?: string;
  country: string;
  website?: string;
  updatedAt?: unknown;
}

export type DemoRole = 'default' | 'organiser' | 'exhibitor' | 'partner' | 'visitor' | 'super_admin';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  privateContact: UserPrivateContact | null;
  authReady: boolean;
  isSuperAdmin: boolean;
  demoRole: DemoRole;
  effectiveRole: Exclude<DemoRole, 'default'>;
  setDemoRole: (role: DemoRole) => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// Super-admin promotion should be granted server-side (a Firestore
// `admins/{uid}` document or `users/{uid}.role === 'super_admin'`). No admin
// email is hardcoded in source; an optional build-time allowlist address can
// be provided via VITE_SUPER_ADMIN_EMAIL.
const SUPER_ADMIN_EMAIL = (import.meta.env.VITE_SUPER_ADMIN_EMAIL ?? '').trim().toLowerCase();

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateContact, setPrivateContact] = useState<UserPrivateContact | null>(null);
  const [hasAdminDoc, setHasAdminDoc] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [demoRole, setDemoRole] = useState<DemoRole>('default');

  const loadUserRecords = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setProfile(null);
      setPrivateContact(null);
      setHasAdminDoc(false);
      return;
    }

    const uid = firebaseUser.uid;
    try {
      const profileSnap = await getDoc(doc(db, 'users', uid));
      setProfile(profileSnap.exists() ? (profileSnap.data() as UserProfile) : null);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${uid}`);
    }

    try {
      const contactSnap = await getDoc(doc(db, 'users', uid, 'private', 'contact'));
      setPrivateContact(contactSnap.exists() ? (contactSnap.data() as UserPrivateContact) : null);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${uid}/private/contact`);
    }

    try {
      const adminSnap = await getDoc(doc(db, 'admins', uid));
      setHasAdminDoc(adminSnap.exists());
    } catch {
      setHasAdminDoc(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      await loadUserRecords(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadUserRecords]);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const signOutUser = useCallback(async () => {
    setDemoRole('default');
    await signOut(auth);
  }, []);

  const refreshProfile = useCallback(async () => {
    await loadUserRecords(auth.currentUser);
  }, [loadUserRecords]);

  const isSuperAdmin =
    (SUPER_ADMIN_EMAIL !== '' &&
      Boolean(user?.emailVerified && user?.email?.toLowerCase() === SUPER_ADMIN_EMAIL)) ||
    hasAdminDoc ||
    profile?.role === 'super_admin';

  const effectiveRole: Exclude<DemoRole, 'default'> =
    demoRole !== 'default'
      ? demoRole
      : profile?.role ?? (isSuperAdmin ? 'super_admin' : 'visitor');

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        privateContact,
        authReady,
        isSuperAdmin,
        demoRole,
        effectiveRole,
        setDemoRole,
        signInWithGoogle,
        signOutUser,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
