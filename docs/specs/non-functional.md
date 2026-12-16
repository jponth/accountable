# Spec: Non-functional

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

## Decisions

20\. **The free plan sleeps.** Render's free plan puts a web service to sleep after about 15 minutes with no requests, and the next request wakes it, which can take up to a minute. That first load is slow and the spec accepts it: keeping the service awake needs a paid plan or a pinging service, both out of this change.

## Requirements

- **NFR-01** Runs on this computer with `npm run dev`. With the Supabase settings in `.env` (NFR-08) it uses Supabase and real sign-in, and needs an internet connection. Without them it runs in local mode (decision 18) and needs no internet after install.
- **NFR-02** Every screen loads, and every action responds, in under a second with the sample data, on this computer and on Render once the service is awake. The first request after Render's free plan has put the service to sleep is the exception (decision 20).
- **NFR-03** Keyboard: every action can be done by keyboard, focus is always visible, dialogs trap focus and return it when closed, and pipeline cards can be moved by keyboard.
- **NFR-04** Text contrast is at least 4.5:1, or 3:1 for large text, in both light and dark mode. Every control has a label.
- **NFR-05** No errors in the browser console, apart from the browser's own "Failed to load resource" line for a request the app expects to be refused and handles on screen: a wrong password (AUTH-03) and an ended session (AUTH-06). The end-to-end tests allow only the named request with the named status; any other console error fails them.
- **NFR-06** The shared app runs on Render's free plan as one web service at its onrender.com address. FastAPI serves both the built frontend and the API, and the database migrations run each time it starts. A `render.yaml` in the repo describes the service.
- **NFR-07** On Render, the app refuses to start unless all three Supabase settings are there, so it never falls back to local mode.
- **NFR-08** The settings are `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`: in `.env` on this computer, and entered in Render's dashboard for the shared app, never written in `render.yaml` or anywhere else in the repo. It takes all three or none: the app refuses to start with only some of them, and says which are missing.
- **NFR-09** The built app runs on this computer the same way Render runs it, with one documented command, signed in against Supabase.
- **NFR-10** `npm run check` and CI always run in local mode, whatever `.env` holds. They never touch Supabase, need no internet connection once installed, and CI needs no secrets.
- **NFR-11** Every unit test runs in under a second on this computer, because CI runs on a much slower machine.
