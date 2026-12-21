# PrepTrackOS GitHub Sync
The signed-in **GitHub Sync** page exports saved SQL, War Room and Coding Lab solutions, optional question descriptions, a README and status metadata. ZIP export needs no GitHub credentials. GitHub synchronization adds or updates files under `preptrack-sync/` in a personal authorized repository, with no forced updates or deletion. Export is opt-in; private repositories are preferred. Existing cloud assessment history is capped at 200 recent records and drafts remain device-local. Old session-only or unscoped drafts cannot be restored.

## One-time administrator setup
1. In the project owner's GitHub account, visit [New GitHub App](https://github.com/settings/apps/new). Choose a unique name, e.g. PrepTrackOS Portfolio Sync. Homepage: `https://www.preptrackos.online`.
2. Callback URL: `https://www.preptrackos.online/api/github-sync`. Leave **Expire user authorization tokens** enabled; leave **Request user authorization (OAuth) during installation**, device flow and webhooks disabled. Optional setup URL: `https://www.preptrackos.online/github-sync`.
3. Repository permissions: **Contents: Read and write**; Metadata: Read-only (mandatory). All other permissions: No access. Allow installation on **Any account**. Create the app.
4. In the app settings, generate a client secret. In the Vercel project **Settings → Environment Variables**, set the following as server-only Production variables (do not use VITE_ prefixes, commit or share secrets):
   - `GITHUB_SYNC_CLIENT_ID`: GitHub App Client ID (not numeric App ID)
   - `GITHUB_SYNC_CLIENT_SECRET`: generated client secret
   - `GITHUB_SYNC_APP_SLUG`: slug displayed in the app's public page URL (github.com/apps/SLUG)
   - `GITHUB_SYNC_SESSION_SECRET`: random secret, at least 64 characters. Generate with `openssl rand -hex 32` locally.
5. Redeploy production. GET `/api/github-sync` should report `{"configured":true}`. Test with both an empty and an initialized private repository and a non-admin user. Reconnect after the short-lived authorization expires.

## User workflow
Open GitHub Sync → Connect GitHub → authorize the app on the specific personal repository → Refresh repos → select content → Sync all selected files. Empty repositories are initialized with the first portfolio file and then the remaining files are uploaded. Existing repositories retain their history and files outside the selected export paths. Branch protection may prevent direct commits; choose a suitable repo. Public uploads require explicit confirmation. No automatic/background upload; use the ZIP if the app is not configured. Disconnect clears the local connection cookie; revoke GitHub authorization from GitHub settings if desired. Do not include confidential code or restricted assessment content.
