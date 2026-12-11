# **Queue class roadmap**

## **Overview**

The `Queue` class in `src/lib/player/queue.ts` uses one flat list. `tracks` holds history, the current track and everything upcoming, and `pointer` holds the uid of the current track. Rearranging is a plain array move, so a queued song can go after any album track. The only hard part is shuffle, which phase 6 handles by keeping each queued track attached to whatever plays before it.

Phases 1–7 are pure logic with no audio or network code, so they can be finished and tested before `Player` is involved. That makes them the natural first PR.

## **Phase 3: Editing**

Every position counts from the current track: `0` is the first upcoming slot.

* `add(tracks, position: "next" | "end-queue" | "end" | number)` accepts one track or an array.  
  * `"next"` plays straight after the current track.  
  * `"end-queue"` goes after the last contiguous `provider: "queue"` item following the current track. This is the default for "Add to queue", so queued tracks play in the order they were added, ahead of the context.  
  * `"end"` goes at the end of the list.  
* `remove(uid)` refuses to remove the current track and returns a boolean.  
* `move(uid, toUpcomingIndex)` reorders upcoming entries only. Because everything sits in one array, this one method covers "put a queued song after album track 7".  
* `clear("queue" | "upcoming")` removes either only the queued items or everything after the current track.

**Tests:** two calls with `"end-queue"` keep their order, `"next"` jumps ahead of them, moving to after a context track works, and removing or moving the current track is rejected.

## **Phase 4: Repeat**

* **Repeat track:** `next({ auto: true })` returns the same track and leaves the pointer where it is. `next({ auto: false })` still moves on, so the Next button keeps working.  
* **Repeat context:** at the end of the list, wrap to the first context entry. Before wrapping, drop the queued entries that have already played, so a queued song isn't repeated along with the album.  
* `setRepeat("off" | "context" | "track")` is one method, so `repeating_context` and `repeating_track` can never both be true.

**Tests:** for each repeat mode, check the end of the list with both `auto` values, and that wrapping removes played queue entries.

## **Phase 5: Played-queue cleanup**

A queued track that has played stays in `previous`, so Prev can go back to it. It is removed only on wrap (phase 4\) or on `load`. This needs no extra code; it is written down as its own phase because shuffle relies on it.

## **Phase 6: Shuffle**

* Store `#originalOrder: string[]`, the context uids in their real order, recorded in `load`.  
* `setShuffle(true)` shuffles the upcoming context entries with Fisher–Yates. Each queued entry stays attached to the entry directly before it, as it was when shuffle was switched on. History and the current track don't move.  
* `setShuffle(false)` puts upcoming context entries back in `#originalOrder`, starting after the current track's original position. Queued entries stay attached the same way. Context tracks already played during shuffle stay in history and are not played a second time.  
* Starting an album with shuffle on is `load` followed by shuffling everything after the start track.

**Tests:** inject the random source (`constructor(..., rng = Math.random)`) so shuffle is deterministic in tests. Check that queued entries stay attached through shuffle on and off, and that unshuffle continues from the right place.

## **Phase 7: Snapshot for subscribers**

`snapshot(limit = 50)` returns `{ prev_tracks, next_tracks, queue_revision, context, options }` as a new `QueueSnapshot` type. `SquishedPlayer.queue` currently holds the live `Queue` instance; change it to `QueueSnapshot`. The snapshot returns copied arrays so React gets new references.

## **Phase 8: Wire into Player**

* `player.queue = new Queue()`. Add `playContext(...)`, `next()`, `prev()`, and `add` / `remove` / `move` that forward to the queue and then push to subscribers.  
* `onended` calls `this.#loadAndPlay(queue.next({ auto: true }))`, or `stop()` if that returns `null`.  
* Register the media-session handlers for `nexttrack` and `previoustrack`.  
* ~~Change `.every` to `.forEach` in `#pushToSubscribers`.~~ Done: it already uses `.forEach`.

## **Phase 9: UI**

Next and Prev buttons, a queue list in the sidebar with drag-to-reorder, and an "Add to queue" context-menu item.

## **Phase 10 (optional): Persistence**

Save the queue to Navidrome with Subsonic's `savePlayQueue`, debounced, and restore it with `getPlayQueue` on load. The existing `streamSubsonicRequest` helper covers both calls.


---

# **Implementation plan**

## **Status**

Phases 1–6 are done in `src/lib/player/queue.ts`: `load`, `next`, `prev`, `jump`, `add` (one track or an array), `remove`, `move`, `clear`, `setRepeat` and `setShuffle`, with tests in `queue.test.ts`. The constructor takes `(init?, rng = Math.random)`. With shuffle on, `load` puts the start track first with empty history and shuffles every other context track after it, so tracks before `startIndex` still get played. Phase 7 is done too: `snapshot(limit)` returns a `QueueSnapshot`, which also has `prev_count` / `next_count` so the UI can show how many entries were cut off. Its arrays are new each time, but the entries themselves are shared, since the queue never changes one in place. `SquishedPlayer.queue` is now a `QueueSnapshot`. Phase 8 is done in code (`tsc` and `bun run build` pass; the manual browser check is still to do). `play()` now only resumes, and new tracks go through `#loadAndPlay`. Restarting the entry that is already loaded reuses its `src`. `mapSongToQueueTrack` is deleted, and the pages pass plain `Track`s to `playContext`. The home page's test tracks each play as a one-song `"song"` context. **Not done:** `playback_speed`. `position_cursor` counts wall-clock time, so setting `audio.playbackRate` would make the seekbar drift. The cursor has to take the rate into account first. Next up: phase 9 (UI).

## **Phase 3: Editing**

* `add(tracks: Track | Track[], { position })`: turn the input into an array, work out `target` once with the existing `switch`, insert every track in one splice, and call `#bump()` once. Return the wrapped entries.
* `remove(uid)`: return `false` if the uid is the current track or isn't found. Otherwise filter it out and bump.
* `move(uid, toUpcomingIndex)`: reject the current track and anything in history. Splice the entry out, clamp the index to the upcoming range, and splice it back in.
* `clear("queue" | "upcoming")`: filter only `slice(index + 1)`.
* Every mutation goes through one private `#setTracks(next)` that assigns the array and bumps, so revision handling stays in one place.

## **Phase 4: Repeat**

* All writes to the two repeat booleans go through `setRepeat(mode)`. `QueueOptions` keeps its current shape for now.
* `next({ auto })`: when `repeating_track && auto`, return `current` unchanged and bump the revision so Player restarts it.
* At the end of the list with `repeating_context`, rebuild `#tracks` from context entries only, ordered by `#originalOrder` (or freshly shuffled when shuffle is on), and point at the first one. This drops played queue entries automatically. It also avoids relying on history order, which shuffle scrambles.

## **Phase 6: Shuffle**

* `#originalOrder` stores context **uids**, set in `load`, so it survives `remove` and `move`. Filter it to uids still in the list whenever it is used.
* A helper, `#blocks(upcoming)`, splits upcoming into:
  * a leading run of queue entries, attached to the current track and never moved;
  * blocks of `[contextEntry, ...queueEntriesAfterIt]`.
* `setShuffle(true)`: Fisher–Yates over the blocks using the injected `rng`, then flatten.
* `setShuffle(false)`: sort the blocks by original index, then rotate them so the blocks after the current track's original index come first, followed by the earlier ones that haven't played yet.
* If `shuffling` is already on, `load` shuffles everything after the start track.
* The constructor becomes `constructor(init?, rng = Math.random)`.

## **Phase 7: Snapshot**

* Add a `QueueSnapshot` type to `player.types.ts`: `{ prev_tracks, next_tracks, current, queue_revision, context, options }`.
* `snapshot(limit = 50)` copies the slices and `{ ...options }`. Player sends this instead of the `Queue` instance, so React Compiler memoisation sees new references.

## **Phase 8: Player wiring** (`src/lib/player/player.ts`)

* Split the current `play(track?)` into a private `#loadAndPlay(track)` for the transcode and `src` path, and a public `play()` that resumes. Keep `play(track)` as a thin wrapper until the call sites are migrated.
* `playContext(context, tracks, startIndex)` calls `queue.load(...)`, then `#loadAndPlay(queue.current)`.
* `next()` calls `queue.next({ auto: false })`, then loads the result, or calls `stop()` on `null`.
* `prev()` seeks to 0 if `audio.currentTime > 3`. Otherwise it calls `queue.prev()`, and seeks to 0 if that returns `null`.
* `onended` calls `queue.next({ auto: true })` and loads the result, or calls `stop()` on `null`. Don't report "stopped" between tracks.
* `add`, `remove`, `move`, `clear`, `jump`, `setShuffle` and `setRepeat` each call the queue method, then `#pushToSubscribers()`. `playback_speed` sets `audio.playbackRate`.
* Move media-session setup into one `#registerActions()` (it is duplicated in the constructor and `#updateMediaSession`), and add `nexttrack` and `previoustrack`.
* Call sites: double-click on the album, artist and home pages switches to `player.playContext({ id, type, name }, tracks, i)`.

## **Phase 9: UI**

* Add Prev, Next, shuffle and repeat buttons to the `PlayerProvider` sidebar, with their icons in `src/components/icons.tsx`.
* Add `src/components/player/QueueList.tsx`, which renders `next_tracks` keyed by `uid`:
  * clicking an entry calls `player.jump(uid)`;
  * drag-to-reorder uses native HTML5 drag events, so no new dependency, and calls `player.move(uid, index)`.
* Add "Play next" and "Add to queue" to a small context menu on the shared track-row component.

## **Phase 10: Persistence**

* Subsonic's `savePlayQueue` stores only song ids, the current track and the position, so provider and context are lost. On restore, load the list as a context of type `"song"` and treat every entry as context.
* Save with a 5 s debounce on revision changes, and flush on `pagehide`.
* Add an `/api/playqueue` route that uses `streamSubsonicRequest`.
* Testing note: this writes to the `public` test account's play queue. That is user data, not server config, so it stays within the "don't modify the server" rule.

## **Verification**

* Run `bun test src/lib/player/queue.test.ts` after each of phases 3–7, using the tests listed in each phase.
* Run `bunx tsc --noEmit` after phases 7 and 8.
* Phases 8–9, manual check: `bun dev`, log in as public/public, then play an album from track 3, use Next and Prev, let a track end, add to the queue, reorder, toggle shuffle and repeat, and try the media keys.
