import { GithubAuthProvider, OAuthProvider } from 'firebase/auth';

export const SOCIAL_PROVIDERS = [
  { id: 'github', firebaseId: 'github.com', label: 'GitHub' },
  { id: 'microsoft', firebaseId: 'microsoft.com', label: 'Microsoft' },
] as const;
export type SocialProvider = typeof SOCIAL_PROVIDERS[number]['id'];
type ProviderEnv = { VITE_AUTH_GITHUB_ENABLED?: string; VITE_AUTH_MICROSOFT_ENABLED?: string };

// Roll out only after Firebase has valid OAuth credentials. These are public
// availability flags, never OAuth secrets; default off in every environment.
export function socialProviderEnabled(id: SocialProvider, env: ProviderEnv = { VITE_AUTH_GITHUB_ENABLED: import.meta.env?.VITE_AUTH_GITHUB_ENABLED, VITE_AUTH_MICROSOFT_ENABLED: import.meta.env?.VITE_AUTH_MICROSOFT_ENABLED }): boolean {
  return (id === 'github' ? env.VITE_AUTH_GITHUB_ENABLED : env.VITE_AUTH_MICROSOFT_ENABLED) === 'true';
}

export function createSocialProvider(id: SocialProvider) {
  if (id === 'github') {
    const provider = new GithubAuthProvider();
    // Email access helps Firebase identify existing accounts. No repo scopes:
    // GitHub Sync's repository authorization remains a separate operation.
    provider.addScope('user:email');
    return provider;
  }
  if (id === 'microsoft') {
    const provider = new OAuthProvider('microsoft.com');
    provider.setCustomParameters({ prompt: 'select_account', tenant: 'common' });
    return provider;
  }
  throw new Error('Unsupported sign-in provider.');
}

export function socialAuthErrorMessage(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  const messages: Record<string, string> = {
    'auth/account-exists-with-different-credential': 'An account with this email already exists. Sign in with your original method, then open Profile → Linked sign-in methods to connect this provider. Your existing progress stays with that account.',
    'auth/email-already-in-use': 'This email already belongs to an account. Sign in to that account first and link your new provider from Profile.',
    'auth/credential-already-in-use': 'This sign-in method is already connected to another PrepTrack account. Use that account or choose another provider; accounts were not merged.',
    'auth/provider-already-linked': 'This sign-in method is already linked to your current account.',
    'auth/operation-not-allowed': 'This sign-in method is not configured yet. Please continue with Google or email.',
    'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow popups for PrepTrackOS and try again.',
    'auth/popup-closed-by-user': 'The sign-in window was closed. No sign-in was completed.',
    'auth/cancelled-popup-request': 'The sign-in request was interrupted. Please try again.',
    'auth/unauthorized-domain': 'This website is not authorized for this sign-in method. Please use Google or email on the official PrepTrackOS website.',
    'auth/network-request-failed': 'Network error. Check your connection and try again.',
    'auth/too-many-requests': 'Too many attempts. Please wait and try again.',
    'auth/requires-recent-login': 'Please sign out and sign back in using your original method before linking a provider.',
    'auth/user-disabled': 'This account has been disabled.',
    'preptrack/verification-required': 'Verify your existing account email before linking a new sign-in method.',
    'preptrack/session-changed': 'Your sign-in session changed. Sign in to your original account and try again.',
    'preptrack/provider-disabled': 'This sign-in method is not available yet. Please use Google or email.',
  };
  // Never display raw OAuth errors, URLs or credential payloads to the user.
  return (code && messages[code]) || 'Unable to complete sign-in. Please try again or use your original sign-in method.';
}

export function socialAuthError(code: string): Error {
  return Object.assign(new Error('Social authentication could not be completed.'), { code });
}
