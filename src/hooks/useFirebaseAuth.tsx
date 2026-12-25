import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { 
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  linkWithPopup,
  GoogleAuthProvider,
  signInWithPhoneNumber,
  RecaptchaVerifier,
  ConfirmationResult,
  sendPasswordResetEmail,
  updatePassword,
  signOut as firebaseSignOut,
  updateProfile,
  sendEmailVerification
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { createSocialProvider, socialAuthError, socialProviderEnabled, type SocialProvider } from '@/features/auth/socialProviders';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signUp: (email: string, password: string, name?: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signInWithGoogle: () => Promise<{ error: Error | null }>;
  signInWithSocial: (provider: SocialProvider) => Promise<{ error: Error | null }>;
  linkSocialProvider: (provider: SocialProvider) => Promise<{ error: Error | null }>;
  sendPhoneOTP: (phoneNumber: string, recaptchaVerifier: RecaptchaVerifier) => Promise<{ error: Error | null; confirmationResult?: ConfirmationResult }>;
  setupRecaptcha: (containerId: string, existingVerifier?: RecaptchaVerifier | null) => RecaptchaVerifier;
  verifyPhoneOTP: (confirmationResult: ConfirmationResult, otp: string) => Promise<{ error: Error | null }>;
  resetPassword: (email: string) => Promise<{ error: Error | null }>;
  sendVerificationEmail: () => Promise<{ error: Error | null }>;
  reloadUser: () => Promise<boolean>;
  needsEmailVerification: boolean;
  updateUserPassword: (newPassword: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function FirebaseAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signUp = async (email: string, password: string, name?: string) => {
    try {
      const result = await createUserWithEmailAndPassword(auth, email, password);
      try {
        await sendEmailVerification(result.user);
      } catch {
        // surfaced later via resend button
      }
      if (name && result.user) {
        await updateProfile(result.user, { displayName: name });
        // Refresh the user state to include the updated displayName
        await result.user.reload();
        setUser({ ...result.user });
      }
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(auth, email, password);
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signInWithGoogle = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signInWithSocial = async (provider: SocialProvider) => {
    try {
      if (!socialProviderEnabled(provider)) throw socialAuthError('preptrack/provider-disabled');
      // An existing authenticated user must link, not replace, their account.
      if (auth.currentUser) throw socialAuthError('preptrack/session-changed');
      await signInWithPopup(auth, createSocialProvider(provider));
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const linkSocialProvider = async (provider: SocialProvider) => {
    try {
      if (!socialProviderEnabled(provider)) throw socialAuthError('preptrack/provider-disabled');
      const current = auth.currentUser;
      if (!current || current.isAnonymous) throw socialAuthError('preptrack/session-changed');
      if (!current.emailVerified && current.providerData.some(p => p.providerId === 'password')) {
        throw socialAuthError('preptrack/verification-required');
      }
      const uid = current.uid;
      const social = createSocialProvider(provider);
      if (current.providerData.some(p => p.providerId === social.providerId)) {
        throw socialAuthError('auth/provider-already-linked');
      }
      // Firebase links credentials to the authenticated UID. Never sign in
      // with the new provider, auto-merge accounts, or overwrite user data.
      const result = await linkWithPopup(current, social);
      if (result.user.uid !== uid || auth.currentUser?.uid !== uid) {
        throw socialAuthError('preptrack/session-changed');
      }
      const refreshed = auth.currentUser;
      setUser(Object.assign(Object.create(Object.getPrototypeOf(refreshed)), refreshed));
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const setupRecaptcha = (containerId: string, existingVerifier?: RecaptchaVerifier | null) => {
    // Clear existing verifier if present
    if (existingVerifier) {
      try {
        existingVerifier.clear();
      } catch (e) {
        // Ignore clear errors
      }
    }
    
    // Clear the container element
    const container = document.getElementById(containerId);
    if (container) {
      container.innerHTML = '';
    }
    
    return new RecaptchaVerifier(auth, containerId, {
      size: 'invisible',
      callback: () => {
        // reCAPTCHA solved
      }
    });
  };

  const sendPhoneOTP = async (phoneNumber: string, recaptchaVerifier: RecaptchaVerifier) => {
    try {
      const confirmationResult = await signInWithPhoneNumber(auth, phoneNumber, recaptchaVerifier);
      return { error: null, confirmationResult };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const verifyPhoneOTP = async (confirmationResult: ConfirmationResult, otp: string) => {
    try {
      await confirmationResult.confirm(otp);
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const resetPassword = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email);
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const updateUserPassword = async (newPassword: string) => {
    try {
      if (auth.currentUser) {
        await updatePassword(auth.currentUser, newPassword);
      }
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const sendVerificationEmail = async () => {
    try {
      if (!auth.currentUser) throw new Error('No signed-in user.');
      if (auth.currentUser.emailVerified) throw new Error('Your email is already verified.');
      await sendEmailVerification(auth.currentUser);
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const reloadUser = async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    setUser(refreshed ? Object.assign(Object.create(Object.getPrototypeOf(refreshed)), refreshed) : null);
    return !!refreshed?.emailVerified;
  };

  const needsEmailVerification = !!user
    && !user.emailVerified
    && user.providerData.length > 0
    && user.providerData.every((p) => p.providerId === 'password');

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      loading, 
      signUp, 
      signIn, 
      signInWithGoogle, 
      signInWithSocial,
      linkSocialProvider,
      sendPhoneOTP,
      verifyPhoneOTP,
      resetPassword, 
      sendVerificationEmail,
      reloadUser,
      needsEmailVerification,

      updateUserPassword, 
      signOut,
      setupRecaptcha
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useFirebaseAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useFirebaseAuth must be used within a FirebaseAuthProvider');
  }
  return context;
}

