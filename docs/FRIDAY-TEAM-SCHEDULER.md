# Friday Team Scheduler

Open Staff Guide > Friday Team Scheduler. Ti signs in using her authorized Google account, selects a Friday, loads the prior four weeks and current schedule, assigns coaches, reviews recorded time off, and previews the changes. After confirming, copy the Slack draft. Denver continues to mirror the Calendar schedule into 7Shifts.

- By default, regular practices are 4:30–5:30 p.m. and 5:15–6:15 p.m. Mountain Time. Existing Saturday combined make-up practices are detected from the calendar.
- The tool only writes to the single writable calendar named Friday Team. It expands recurring series and edits individual event occurrences by event ID, never their parent series. The general "DO NOT DELETE" Friday Team event is excluded. Duplicate staffing events must be resolved in Google Calendar.
- Recorded requested time off is read from the Staff Requested Time Off calendar (if available). It is not a substitute for manager approval, and missing assignments are not assumed to be absences.
- Existing event descriptions retain their remaining notes and links; a generated schedule block replaces the old staffing rows. The preview shows the exact proposed text.
- Every publication requires a preview and confirmation. Event versions are checked again before writing, and new events have deterministic IDs. If a partial save occurs, reload before retrying.
- The Slack message is a draft. Nothing is sent automatically.

## OAuth Configuration

The scheduler uses Google Identity Services with the existing public OAuth web client ID. No OAuth client secret is included, and no new Supabase project, calendar data store, or server is needed. The access token and loaded scheduling data are held in React memory; leaving the scheduler, signing out, or token expiry discards them. Authorization is enforced by Google account consent and Calendar ACLs. The email check restricts the scheduler UI to Ti's verified account; it is not a substitute for Google authorization.

The Google Cloud OAuth web client must permit the JavaScript origin `https://track001.github.io`, have Calendar API enabled, and allow the required calendar scopes. If Google reports an origin mismatch, add that origin in the existing OAuth client settings. The app requests calendar-list read access and event read/write access, along with basic account identification; it does not request Drive or Gmail access.

If the consent is cancelled, sign-in expires, a calendar is inaccessible, or duplicate events prevent a safe change, use Google Calendar directly. No private calendar IDs, roster data, or credentials belong in the public repository.

## Test

`node --experimental-strip-types scripts/test-friday-team.mjs` tests date conversion, holiday detection, event matching, duplicate prevention, availability, overlap validation, description preservation, and Slack formatting. Real Google sign-in and writes require Ti's consent and should be rehearsed on a future non-production test occurrence.
