# GitHub and Microsoft sign-in

PrepTrackOS continues to use the existing Firebase project and user IDs. Google
and email/password login, verification and password reset are unchanged.

GitHub and Microsoft login are separately gated by public build-time flags.
Until a provider is correctly configured, its buttons show **Setup pending**.
Never put OAuth client secrets in VITE_ variables, source code, browser storage,
or GitHub. GitHub login does not authorize repository access; GitHub Sync is a
separate feature.

## Owner setup (no billing upgrade required for standard social login)

1. Open Firebase Console → prep-track-os → Authentication → Sign-in method.
   Keep the existing **one account per email address** setting enabled. Do not
   delete users, alter existing providers, or enable multiple accounts per email.
   Check authorized domains for the intended production domain.
2. For GitHub: in GitHub Developer settings → OAuth Apps, create a dedicated
   PrepTrackOS login OAuth app (not the GitHub Sync app). Set homepage to
   https://www.preptrackos.online and authorization callback to the exact URI
   shown by Firebase, typically
   https://prep-track-os.firebaseapp.com/__/auth/handler. Enter the OAuth
   Client ID and Client Secret only in Firebase's GitHub provider settings.
3. For Microsoft: in Microsoft Entra → App registrations, register an application
   supporting both organizational directories and personal Microsoft accounts,
   with a Web redirect URI matching the exact Firebase callback above. Create
   a client secret and enter its **value** and the Application (client) ID only
   into Firebase's Microsoft provider settings. Record the expiry for rotation.
   A tenant administrator may need to approve registration.
4. Enable **VITE_AUTH_GITHUB_ENABLED=true** and/or
   **VITE_AUTH_MICROSOFT_ENABLED=true** in Vercel for the appropriate deployment
   environment only after the corresponding Firebase provider is enabled.
   These two flags are not credentials. Rebuild/redeploy after changes.
5. Test on preview first (add the preview hostname as an authorized domain
   if required), then enable on production. Use a test account with known
   practice progress. Keep the legacy login methods enabled.

## Existing users

Sign in using the original Google or password method. Open Profile → Linked
sign-in methods and link GitHub/Microsoft with the provider's popup. Confirm
the same Firebase UID is used before and after linking, then sign out and
sign back in via the linked provider. Practice progress should be unchanged.
If a provider is already attached to another account, stop: the app does not
merge or move account data. Direct sign-in with a different email can create
a new, separate account. No automatic account merging is performed.

## Test checklist

- Google / email sign-in, email registration, and password reset work unchanged.
- Unconfigured providers are unavailable and cannot launch a popup.
- Each configured provider signs in or creates a new user as intended.
- Existing user links each provider and retains their UID and saved progress.
- Credential collision does not merge accounts; sign in to the original account.
- Cancel/close/block the popup, retry, and use legacy sign-in as a fallback.
- Test mobile and desktop. Do not enable flags until actual OAuth verification
  succeeds on the corresponding deployment.

References:
- https://firebase.google.com/docs/auth/web/github-auth
- https://firebase.google.com/docs/auth/web/microsoft-oauth
- https://firebase.google.com/docs/auth/web/account-linking
- https://firebase.google.com/docs/auth/limits
