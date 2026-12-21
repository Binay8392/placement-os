# Unified learning analytics
The application records metadata (section, action, catalog identifier, timestamps, counts and scores) in per-user local storage and syncs to the signed-in user's Firestore subcollection. It never includes code, selected answers, prompts, transcripts, or recordings.

## Firebase security
The new collection is `users/{userId}/learningActivity/{eventId}`. Restrict it to the authenticated owner, using the existing ruleset's user variable if already nested. If the existing owner-only recursive match covers subcollections, no new rule is needed. Otherwise add this specific match **inside** the existing `match /databases/{database}/documents` block; do not replace other rules or make the collection public:

```txt
match /users/{userId}/learningActivity/{eventId} {
  allow read, create, update: if request.auth != null && request.auth.uid == userId;
}
```

Cloud permission errors show a device-only state instead of claiming sync succeeded. Keep account-specific local events until sync completes. The dashboard fetches up to 3,000 most recently updated cloud activity records, plus local records; historical aptitude and Coding Lab imports fetch up to 200 each. Existing account-scoped SQL completion lists and saved code statuses without timestamps are imported as undated milestones, not invented practice sessions. Legacy unscoped data is deliberately not attributed to an account. Capgemini answer progress is now account scoped; old unscoped answers are not migrated.

Study time measures foreground page activity and excludes idle periods beyond two minutes. Focus timer sessions are separately counted; foreground counting is paused during running focus timers. It is an approximate activity measurement, not proof of reading or mastery. Coding Lab grading uses the existing execution provider, which can simulate results. Preparation index weights: coding 40%, aptitude 20%, CS 20%, consistency 10%, interviews 10%; not a placement probability.

## Verification
Run `node --test tests/learning-analytics.test.mjs`; build the Vite app. With two actual authenticated accounts, check SQL, Cloud, DSA, practice attempts, offline retry, and separate account histories. Confirm a second signed-in device sees the first account's analytics with the owner-only rule above. A successful frontend deployment alone does not prove Firestore rules or authenticated cross-device behavior.
