# Internship operations

- Careers: `/careers`; verified applicants submit one stored application per role.
- Applicant tracking: `/internships`; account-owned records and approved PDFs only.
- Administration: `/internships/admin`; verified Firebase account, owner-approved email list and a separate server-verified, rate-limited shared admin passphrase. The designated owner can authorize/revoke up to 15 individual teammate accounts. Teammates edit stages, notes and drafts; only the owner releases documents.
- Private Vercel Blob storage, one record per applicant/role. Optimistic conditional updates protect against overwrites; previews are isolated from production records. Storage is not a relational database; inbox pages are paginated and search/counts cover loaded records. No client storage credentials or public blob URLs.
- Application stages: Submitted → Under review → Shortlisted → Selected → Active → Completed, with rejection/withdrawal paths. An approved offer and dates are required before activation; completion requires 100% progress and end date not in future.
- Letters and certificates are generated from immutable approved snapshots, including a unique ID, start/end dates, issuer and typed signatory. These are electronically issued PDFs, not cryptographically signed documents. Standard PDF fonts have limited non-Latin character support. No automatic external email sends, historical email import, payroll or attendance tracking.
- Required server environment: private Blob credentials (OIDC `BLOB_STORE_ID` or `BLOB_READ_WRITE_TOKEN`), `PT_INTERNSHIP_PASSPHRASE_HASH` (24-byte salt hex, colon, 64-byte scrypt hash hex), `PT_INTERNSHIP_SESSION_KEY` (48 random bytes hex). Do not use VITE_ prefixes or store raw passwords or passphrases in Git.
- The owner must complete Firebase email verification and sign in. Teammates use their own verified accounts and the separate passphrase; rotate it privately when necessary. Unlock expires after 30 minutes; revoking a teammate invalidates authorization on the next API request.
- Unit tests use synthetic data and a mocked private store; no real candidate data is generated.
