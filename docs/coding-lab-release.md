# Coding Lab rollout

The app uses Firebase as the identity provider. Deploy these changes together in staging before releasing the browser build.

1. Configure Firebase third-party authentication in Supabase for the same project used by the web app. Issue the Firebase custom claim `role=authenticated` from a trusted admin environment, preserve other claims, and refresh existing sessions. The client forwards the Firebase ID token. Test REST access with a non-UUID Firebase subject. Legacy UUID columns referencing auth.users require a separate, verified mapping or data migration before Firebase accounts can use those rows. Never infer ownership from email or browser input.
2. Back up and inspect existing policies and owners. Apply migrations through `20260919000000_ownership.sql`. It replaces policies on the listed tables. Community reads are shared among members. Writes are owner-only. Check existing community voting flows that update another author's rows. Move shared counters to validated database operations if needed.
3. Set FIREBASE_PROJECT_ID in Edge secrets. Keep service credentials and AI provider keys server-side. Deploy coding-execution, coding-ai-coach, ai-chat, mock-interview and send-reminder with the shared authorization module and config together. Gateway JWT checks are replaced by verification of signed Firebase ID tokens in each handler. Never deploy the config with older handlers.
4. Enforce Firestore rules on users/{uid}/codingAttempts/{id}. Require request.auth.uid == uid on reads, and also request.resource.data.userId == uid on creates and updates. Deny other access including broader overlapping grants. Check with two accounts. These records are self-reported progress.
5. Verify missing, expired, wrong-project and forged tokens are denied. Start a mock and request coaching from another tab with mode set to practice. Expect 403 until expiry, including after early submission. A different signed-in account should remain unaffected. Test history on a second device. Restricted starts require the deployed lock service.

## Scope

The service registers a timed AI restriction. The browser saves question order, choices, flags and deadline, and calculates scores. These are study simulations. Modified clients can bypass the local quiz or change scores. The practice bank contains answer keys. Do not use these results for hiring decisions.

The execution providers simulate results with code patterns. They do not compile code, measure resource use or validate arbitrary inputs. Local fallback uses public tests only. The private fixture file is part of the Edge source tree, outside the web bundle. Anyone with repository access can read it. Rotate previously published fixtures and provision confidential cases in private storage when deploying an isolated judge.

Practice notes, drafts, bookmarks, self-reviews and the last 100 practice sessions are device-local and keyed by Firebase UID. Local storage is accessible to anyone controlling that browser profile. Existing unscoped drafts are not automatically attributed to a signed-in user. Assessment history also uses the existing Zustand store and Firestore sync.

## Verification

Run npm ci, npm test, npx tsc -b --noEmit, npm run lint and npm run build. Check Edge Functions separately with Deno using `deno check --node-modules-dir=none --no-lock supabase/functions/*/index.ts`.
