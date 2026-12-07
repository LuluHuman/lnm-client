# Bug & improvement review — ln-music-client

## Context
User asked for a review that finds real, breaking bugs (no nitpicks about copy-pasted error strings, nothing invented) plus a list of improvements. All ~800 lines of `src/` were read, including the uncommitted work (`sessionHandler.ts`, `subsonic.ts`, refactored routes, player). `.env` is git-ignored, so no secret leak there.

## Breaking / real bugs

1. **A Navidrome outage or 5xx logs the user out** — [sessionHandler.ts:56-70](src/lib/sessionHandler.ts#L56-L70), [proxy.ts:15](src/proxy.ts#L15)
   - A network error returns `isLoggedIn: null`. Any non-OK status (500, 502, 503) returns `isLoggedIn: false`, the same as a 401.
   - The proxy checks `!isLoggedIn`, so both cases end in `toLogin()`, which **deletes the session cookie**. If the server restarts or blips, every user is signed out.
   - Fix: return `false` only on 401/403. For other failures return `null` plus an error. In the proxy, when the result is `null`, keep the cookie and show a 503 page instead of redirecting.

3. **API routes never save refreshed tokens, so sessions expire mid-use** — cover, playback, transcode-decision, transcode-stream
   - The proxy skips `/api`. Only page loads and the song route write the refreshed token back to the cookie.
   - The app is a single page. If someone leaves it open and keeps playing music longer than Navidrome's session timeout, the JWT in the cookie expires and every API call returns 401 until they reload.
   - Fix: add a `withSession(handler)` helper that runs `checkSession`, calls the handler, and applies `respondWithUpdatedSession` when `newToken` is set. Use it in every route (it also removes the duplicated boilerplate).

4. **Clicking quickly between tracks leaks a playback-report interval forever** — [player.ts:75-93](src/lib/player/player.ts#L75-L93)
   - `play()` clears the interval, then awaits several network calls, then starts a new interval. Two overlapping `play()` calls both clear (nothing), then both start one. The first handle is overwritten and never cleared. It keeps sending "playing" every 60 s, even after stop or pause.
   - The same race can play the wrong song: track A's transcode decision can resolve after track B's metadata was set, so the src is A while the metadata and reports say B.
   - Fix: keep a `playToken` counter (bail out after each await if it has changed), and always clear the interval inside `startPlaybackInveral` before setting a new one.

5. **Playback is blocked by scrobble reporting** — [player.ts:80](src/lib/player/player.ts#L80), [player.ts:88-91](src/lib/player/player.ts#L88-L91)
   - `await reportPlaybackState("starting")` runs before the audio is even loaded. If `reportPlayback` fails (an older Navidrome without that OpenSubsonic extension, or a temporary error), `play()` throws and the song never plays.
   - `audio.play()` is not awaited, so autoplay or decode failures become unhandled rejections. After two network round-trips the user gesture may also have expired, which is mainly a problem on Safari/iOS.
   - Fix: fire the reports without blocking and catch their errors. Await `audio.play()` and surface its error.

6. **Login loops forever over plain HTTP (except localhost)** — [sessionHandler.ts:27](src/lib/sessionHandler.ts#L27)
   - `secure: true` means browsers drop the cookie on `http://192.168.x.x:3000` and similar. Login succeeds, the redirect to `/` has no cookie, and the user is sent back to `/login`.
   - This only matters if you plan to serve over LAN HTTP. Fix: `secure: process.env.NODE_ENV === "production"`, or an env flag.

## Improvements (not breaking)

**Security**
- The session cookie is `httpOnly: false` and holds the Navidrome JWT plus the Subsonic token and salt. Any XSS can steal full account access. Make it `httpOnly: true`; nothing on the client reads it.
- [subsonic.ts:15](src/lib/subsonic.ts#L15) runs `console.log({ session, params })`, which writes credentials to server logs. Remove it, along with the `console.log(body)` in the playback route.
- Add `maxAge` to the cookie. Right now it is a browser-session cookie with no expiry.

**Performance**
- `checkSession` makes a keepalive round-trip to Navidrome (up to 5 s timeout) on **every** request, including every audio range/seek request and every cover image. Consider caching the validation for a short time (e.g. 30-60 s keyed by token), or skipping it on stream/cover routes and letting Navidrome's own 401 be the check.
- Cover responses carry no `cache-control`, so images are re-fetched through the proxy every time. Pass through `cache-control`/`etag`/`last-modified`, or set `private, max-age=86400`.

**Correctness / robustness**
- [cover/route.ts:10](src/app/api/album/[id]/cover/route.ts#L10): a missing `size` becomes the literal string `size=undefined` in the URL. Filter out undefined params in `streamSubsonicRequest`.
- `try { return streamSubsonicRequest(...) } catch` in each route does nothing without `await`. It is harmless because the helper catches internally, but it is dead code. Drop it.
- [player.ts:84](src/lib/player/player.ts#L84): `encodeURIComponent(transcodeParams)`.
- The `navigator.mediaSession` calls in the constructor and in stop/pause/play have no `"mediaSession" in navigator` guard (`updateMediaSession` already has one).
- In `streamSubsonicRequest`, a Subsonic error comes back as HTTP 200 with `status:"failed"`. Callers like `Transcode.getDecision` handle this, but the cover `<img>` gets JSON. Optional: detect `content-type: application/json` on binary endpoints and map it to 404.

**UX**
- The login page never shows the `?error=` message that the login route sets. Read `searchParams.error` and render it.
- The `?from=` param set by the proxy is ignored. After login the user always goes to `/`. Pass it through a hidden field and redirect to it, allowing only relative paths.
- A logged-in user visiting `/login` isn't redirected away.
- The login logo uses a hashed Navidrome asset path (`android-icon-192x192-D_ka5daf.png`) and `ND_HOST`. It breaks on Navidrome upgrades or when `ND_HOST` is an internal Docker hostname. Ship the icon in `/public`.
- Errors from `player.play()` on double-click are swallowed. Show a toast or error state.

## Proposed execution order (if approved)
1. Bug 1 (outage logout) + bug 3 via a shared `withSession` helper in `src/lib/sessionHandler.ts`, then refactor all 5 API routes to use it (this fixes bug 2 too).
2. Player fixes (bugs 4, 5) in `src/lib/player/player.ts`.
3. Cookie flags (bug 6 + httpOnly + maxAge) and removing credential logging.
4. Optional improvements as wanted (session-check caching, cover caching, login error/from).

## Verification
- `bun run build` to type-check.
- `bun dev`, log in, double-click both tracks quickly. In the Network tab, confirm only one 60 s `playback` interval exists and the playing src matches the metadata.
- Stop Navidrome and reload `/`: you should get an error page, not be logged out. Start it again and reload: you should still be logged in.
- Check that the `session` cookie is HttpOnly and that API responses include `Set-Cookie` when the token refreshes.
- Seek in a track and confirm range requests return 206.
