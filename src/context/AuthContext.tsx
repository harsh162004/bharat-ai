"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
} from "react";

import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInAnonymously,
  GithubAuthProvider,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
} from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";
const githubProvider = new GithubAuthProvider();
interface AuthContextType {
  user: User | null;
  loading: boolean;
  isLoggingIn: boolean;

  loginWithGoogle: () => Promise<void>;
  loginWithGithub: () => Promise<void>;
  loginAnonymously: () => Promise<void>;

  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string) => Promise<void>;

  resetPassword: (email: string) => Promise<void>;

  sendOTP: (phoneNumber: string) => Promise<void>;
  verifyOTP: (otp: string) => Promise<void>;

  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // When true, onAuthStateChanged will hold off setting the user
  // so the LoginScreen can show a toast before redirecting
  const holdRedirect = useRef(false);
  const pendingUser = useRef<User | null>(null);
const confirmationResultRef = useRef<ConfirmationResult | null>(null);
const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (holdRedirect.current) {
        // Store it, apply after the delay in the login/register function
        pendingUser.current = currentUser;
        setLoading(false);
        return;
      }
      setUser(currentUser);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const loginWithGoogle = async () => {
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error("GOOGLE LOGIN ERROR:", error);
      throw error;
    } finally {
      setIsLoggingIn(false);
    }
  };
  const loginWithGithub = async () => {
  if (isLoggingIn) return;

  setIsLoggingIn(true);

  try {
    await signInWithPopup(auth, githubProvider);
  } catch (error) {
    console.error("GITHUB LOGIN ERROR:", error);
    throw error;
  } finally {
    setIsLoggingIn(false);
  }
};
const loginAnonymously = async () => {
  try {
    await signInAnonymously(auth);
  } catch (error) {
    console.error("ANONYMOUS LOGIN ERROR:", error);
    throw error;
  }
};
  const loginWithEmail = async (email: string, password: string) => {
    holdRedirect.current = true;
    try {
      await signInWithEmailAndPassword(auth, email, password);
      // Give LoginScreen 1.8s to show the success toast
      await new Promise((res) => setTimeout(res, 1800));
    } catch (error) {
      holdRedirect.current = false;
      pendingUser.current = null;
      throw error;
    }
    holdRedirect.current = false;
    setUser(pendingUser.current);
    pendingUser.current = null;
  };

  const registerWithEmail = async (email: string, password: string) => {
    holdRedirect.current = true;
    try {
      await createUserWithEmailAndPassword(auth, email, password);
      // Give LoginScreen 2s to show the "Account created" toast
      await new Promise((res) => setTimeout(res, 2000));
    } catch (error) {
      holdRedirect.current = false;
      pendingUser.current = null;
      throw error;
    }
    holdRedirect.current = false;
    setUser(pendingUser.current);
    pendingUser.current = null;
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };
const sendOTP = async (phoneNumber: string) => {
  console.log("PHONE NUMBER RECEIVED:", JSON.stringify(phoneNumber));

  if (!recaptchaVerifierRef.current) {
    recaptchaVerifierRef.current = new RecaptchaVerifier(
      auth,
      "recaptcha-container",
      {
        size: "invisible",
      }
    );
  }

  const confirmationResult = await signInWithPhoneNumber(
    auth,
    phoneNumber,
    recaptchaVerifierRef.current
  );

  confirmationResultRef.current = confirmationResult;
};

const verifyOTP = async (otp: string) => {
  if (!confirmationResultRef.current) {
    throw new Error("OTP not requested yet");
  }

  await confirmationResultRef.current.confirm(otp);
};
  const logout = async () => {
    try {
       if (auth.currentUser) {
  localStorage.removeItem(`sessionId_${auth.currentUser.uid}`);
}
      await signOut(auth);
       setUser(null);
    } catch (error) {
      console.error("LOGOUT ERROR:", error);
      throw error;
    }
  };

  return (
   <AuthContext.Provider
  value={{
  user,
  loading,
  isLoggingIn,
  loginWithGoogle,
  loginWithGithub,
  loginAnonymously,
  loginWithEmail,
  registerWithEmail,
  resetPassword,
  sendOTP,
  verifyOTP,
  logout,
  }}
>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}