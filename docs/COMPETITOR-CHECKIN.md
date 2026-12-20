# Competitor Check-In

The Check-In tab is separate from public results, Community, and PIN-protected judging. Google sign-in authenticates the account. Ti approves or revokes staff requests from **Staff Access**. Initial approved invitations are stored privately, bind to verified Google identities, and remain revocable. Verified Google ID tokens are checked server-side for signature, issuer, audience, expiration, and verified email. Permission is checked on every request. Data API access by anonymous or ordinary authenticated users is revoked. The service-only RPC controls writes; edits use a revision check to prevent other devices' changes from being overwritten.

## Prepare an Event

1. Choose an existing competition, or select New Event. The test event is for practice only.
2. Set the shirt registration cutoff, spectator fee, and ASCL-only finals admission policy with the competition lead.
3. Open Setup & Import. Paste the registration sheet link and select Load Sheet. Grant read-only Google Sheets authorization using the account with access to the spreadsheet. The selected tab (or first visible tab) previews automatically. If authorization or the Sheets API is unavailable, use File > Download > CSV in the original Google Sheet, then upload the file using CSV / TSV File. Alternatively, paste the registration cells including headers. The OAuth project must have the Google Sheets API enabled; do not make private spreadsheets publicly accessible to troubleshoot.
4. The four-block 2026 registration layout (Open Men, Open Women, Citizens Men, Citizens Women) and flat tables are supported. The latter can use Name, Round, Gender, Division, Session, Shirt Size, Date Registered, Age, and ASCL columns. Import ASCL-only lists separately, choosing ASCL Only as the default round; verify entries with a Brawn add-on. Existing entries are not overwritten on import. Identical names within the same round and gender need explicit manual review; add a distinct competitor manually when needed.
5. Registration dates and waivers not in the source remain unknown; shirt size alone does not establish eligibility. Only names and operational fields are stored. Do not store email, DOB, waiver documents, or parent details here.
6. Use a trusted RGP SQL result with one full name per line for valid waivers only. Preview exact unique matches and verify manually when duplicates or unmatched names exist. Confirm waiver validity and the parent/guardian requirement for minors.

## Event Day

On Check-In, search by name, category, or wave. Open Filters to narrow the list by round, wave, and status. Verify the waiver and age group, confirm ASCL participation for minors and Citizens wave, issue shirts based on cutoff/eligibility, and give Brawn competitors a finals wristband. ASCL-only finals admission is configurable and defaults to confirming with the lead. Spectators default to $5. Use Check In, and refresh the roster across devices. Save Details records partial progress. Corrections may be made using Undo Check-In. If the network is down, use paper temporarily and reconcile with the authorized roster later.

The sheet is read-only. This does not automatically query RGP, register anyone, take payments, or change official scoreboards. Sign-in credentials and Google Sheets access tokens are held only in memory. Use approved staff accounts, sign out on shared desktops, and retain data only as required by SCC.

