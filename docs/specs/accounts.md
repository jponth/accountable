# Spec: Sign-in and users

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

## Decisions

15\. **Sign-in is Supabase Auth, checked by the backend.** People sign in with an email and password through Supabase Auth. The browser holds only Supabase's publishable key and the signed-in session. The backend checks the session's token on every API request and takes the user from the token, never from anything else in the request, so nobody can act as someone else by changing a field.

16\. **People are added in Supabase, not in the app.** There's no sign-up page, and the Supabase project must refuse sign-ups too: "Allow new users to sign up" and "Allow anonymous sign-ins" are switched off in its Authentication settings, since the publishable key is public and anyone could otherwise make an account through Supabase's API. Whoever runs Accountable adds each person in Supabase's dashboard, with an email, a password and an optional display name (`display_name` in the user metadata). A person shows by their display name, or by their email when it isn't set.

17\. **The app keeps its own list of users.** Each time someone's token is checked, the backend records their Supabase user id, name and email in a `users` table. Records point at that table for who added them and who last changed them, so names show without asking Supabase, and a person removed from Supabase still shows by their last known name. A changed display name shows after that person's next request.

18\. **Local mode signs in without Supabase.** With none of the Supabase settings in `.env`, the app runs in local mode: the local SQLite file and a built-in sign-in with two test users. The end-to-end tests, ui-check and `npm run dev` without settings all use it, so none of them need a real password, Supabase or an internet connection. Local mode is refused on Render (NFR-07), so it can never be how the shared app signs people in.

## Records

**REC-07 User**

| Field | Type | Required |
|---|---|---|
| id | Supabase user id (or a test user's id in local mode) | yes |
| name | display name, or email when that isn't set, any length | yes |
| email | email text, any length | yes |
| last_seen_at | date and time | set by the app |

Users are kept by the app from sign-in (decision 17), never edited in it, and never deleted. One more user, "Sample data", owns the sample records (SEED-13) and can't sign in.

## Requirements

**Signing in**
- **AUTH-01** Signed out, every page shows the sign-in screen at its own URL, and the URL is kept, so after signing in the person lands on the page they asked for.
- **AUTH-02** The sign-in screen has the wordmark, an email field, a password field and a "Sign in" button. There's no sign-up link and no password reset.
- **AUTH-03** A wrong email or password shows "Email or password is wrong." under the fields, keeps the email and clears the password. It doesn't say which one was wrong.
- **AUTH-04** While signing in, the button reads "Signing in..." and can't be pressed twice.
- **AUTH-05** Signing in lasts across refreshes and restarts of the browser until the person signs out or the session can't be renewed.
- **AUTH-06** When the session ends or the API refuses the token, the app goes back to the sign-in screen, keeping the URL (AUTH-01). Unsaved form input is lost.

**Signing out**
- **AUTH-07** "Sign out" in the user menu (APP-07) ends the session, clears every record the browser holds, and shows the sign-in screen. The next person to sign in on that browser never sees the last person's data, even for a moment.

**The API**
- **AUTH-08** Every API route refuses a request without a valid token, with a 401 and no data. Only these answer without one, and none of them returns records: the built frontend's files (the page, scripts, styles and fonts), so the sign-in screen can load; the health check; the sign-in settings the browser needs (which mode, and in Supabase mode the project URL and publishable key); and, in local mode only, local sign-in. Supabase's Data API, which anyone holding the publishable key can call, can't read or change any table either: on Postgres every table has row-level security with no policies, and Supabase's browser roles (`anon`, `authenticated`) have no grants on them, now or on tables made later. Only the backend, connecting as the tables' owner, touches the data.
- **AUTH-09** The backend takes the user only from the checked token (decision 15). A user id, name or "added by" sent in a request is ignored.
- **AUTH-14** A token from an anonymous Supabase session is refused with a 401, like no token at all, even though Supabase signed it (decision 16).
- **AUTH-15** When the backend can't fetch Supabase's signing keys, or gets back anything but a usable set of keys (an error page, malformed JSON, no keys), it answers 503 with "Can't check who is signed in right now. Try again in a moment.", not 401, because the token may be fine. The browser then keeps its session: on opening the app it tries twice more (after 1 and 3 seconds), and if the backend still can't check, it shows the sign-in screen with that message and keeps the session for the next refresh. Signing in shows the same message. The backend fetches the keys once at startup, so the first request doesn't wait on Supabase, and starts whatever that fetch gets back. A token that's malformed, badly signed, or names a key Supabase doesn't have is still refused with a 401; for an unknown key the backend fetches the keys again at most once every 30 seconds, in case Supabase rotated them.
- **AUTH-16** Every tab of a browser shares one session. When someone signs out, or signs in as someone else, in one tab, every other tab drops what it was showing, unsaved input included, and shows sign-in or the new person, at the same URL. A request a tab makes after the session changed under it, before it has caught up, is never sent, so nothing is saved under the other person's name.

**Who added it**
- **AUTH-10** The header of each organization, contact, deal and delivery detail page shows who added it and when, and who last changed it and when, for example "Added by Jo Smith, Dec 3 · Changed by Sam Lee, Dec 14". If nobody has changed it since it was added, only the first part shows. A Not started delivery has no record yet, so its page shows neither (decision 21).
- **AUTH-11** Each timeline entry (TL-02), each recent-activity row (DASH-12) and each delivery update (DLV-08) shows who added it.

**Local mode**
- **AUTH-12** In local mode (decision 18) the sign-in screen is the same, and two test users can sign in: Alex Morgan (`alex@example.com`) and Sam Patel (`sam@example.com`), with the password `local-only`. Two users let the tests show that "added by" and "changed by" follow whoever is signed in.
- **AUTH-13** In local mode a small "Local mode" tag sits beside the wordmark on every screen, including the sign-in screen, so it's never mistaken for the shared app.
