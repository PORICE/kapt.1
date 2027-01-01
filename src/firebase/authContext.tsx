import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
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
  /** Version of the Terms of Service the account accepted (YYYY-MM-DD). */
  termsVersion?: string;
  /** Server-recorded timestamp of the Terms acceptance. */
  termsAcceptedAt?: unknown;
  /** Version of the Privacy Policy the account accepted (YYYY-MM-DD). */
  privacyVersion?: string;
  /** Server-recorded timestamp of the Privacy Policy acceptance. */
  privacyAcceptedAt?: unknown;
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

let verifiedStaffUid=''
export function noteStaffAccess(uid:string){verifiedStaffUid=uid}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// Platform super admin. Server-side assignment (a Firestore `admins/{uid}`
// document or `users/{uid}.role === 'super_admin'`) is preferred; an optional
// build-time allowlist can be added via VITE_SUPER_ADMIN_EMAIL. Because this
// product ships without a server-side provisioning step, the original platform
// admin address remains a verified fallback.
const SUPER_ADMIN_EMAILS = new Set(
  [
    'bensonporice@gmail.com',
    (import.meta.env.VITE_SUPER_ADMIN_EMAIL ?? '').trim().toLowerCase(),
  ].filter(Boolean)
);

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
      try {
        await loadUserRecords(firebaseUser);
      } catch (error) {
        console.error('Could not restore all session records.', error);
      } finally {
        setAuthReady(true);
      }
    }, (error) => {
      console.error('Could not restore the saved session.', error);
      setUser(null);
      setProfile(null);
      setPrivateContact(null);
      setHasAdminDoc(false);
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadUserRecords]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message.includes('auth/popup-blocked') ||
          error.message.includes('auth/popup-closed-by-user') ||
          error.message.includes('auth/cancelled-popup-request'))
      ) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      throw error;
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setDemoRole('default');
    if(auth.currentUser&&verifiedStaffUid===auth.currentUser.uid){
      verifiedStaffUid=''
      try{
        const {getFunctions,httpsCallable}=await import('firebase/functions')
        await httpsCallable(getFunctions(auth.app),'staffAccess',{timeout:4000})({op:'logout',role:'admin'})
      }catch{/* Always clear the client session even when offline. */}
    }
    await signOut(auth);
  }, []);

  const refreshProfile = useCallback(async () => {
    await loadUserRecords(auth.currentUser);
  }, [loadUserRecords]);

  const isSuperAdmin =
    Boolean(
      user?.emailVerified &&
        user?.email?.toLowerCase() &&
        SUPER_ADMIN_EMAILS.has(user.email.toLowerCase())
    ) ||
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
