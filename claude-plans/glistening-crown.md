# Making the player global across pages

## Context

Right now both `src/app/(app)/page.tsx` and `src/app/(app)/album/[id]/page.tsx` do
`setPlayer(new Player())` in a `useEffect`. Every page gets its own `Player` with its own
`Audio` element. When you navigate, the old page unmounts but its `Audio` keeps playing
(nothing references it anymore, so you can't pause it), and the new page's player has no idea
what's playing. The two players also fight over the `navigator.mediaSession` handlers.

Goal: one `Player` for the whole app, kept alive across client-side navigation, with React
able to re-render when its state changes.

## Recommended approach

### 1. Create the player once, in the `(app)` layout

App Router layouts **don't unmount** when you move between pages under them, so
`src/app/(app)/layout.tsx` is the right owner. Make a client provider:

```tsx
// src/components/player/PlayerProvider.tsx
"use client";
const PlayerContext = createContext<Player | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
	const [player] = useState(() => (typeof window === "undefined" ? null : new Player()));
	return <PlayerContext value={player}>{children}</PlayerContext>;
}
export function usePlayer() {
	const p = use(PlayerContext);
	if (!p) throw new Error("usePlayer must be used inside PlayerProvider");
	return p;
}
```

Wrap `children` in `(app)/layout.tsx` with it. The layout can stay a server component;
only the provider needs `"use client"`.

The `typeof window` guard matters: the constructor uses `navigator` and `new Audio()`,
which don't exist during SSR. (A lazy module-level singleton, `getPlayer()`, also works
and is simpler, but context is easier to test and makes the dependency explicit.)

### 2. Make Player observable so the UI re-renders

`Player` is a mutable class, so React (and especially the React Compiler, which this project
enables) won't notice when `track.metadata` changes or play/pause happens. Add a small
subscribe/snapshot API and read it with `useSyncExternalStore`:

```ts
// in Player
private listeners = new Set<() => void>()
private snapshot: PlayerSnapshot = { status: "idle", track: undefined }
subscribe = (fn: () => void) => { this.listeners.add(fn); return () => this.listeners.delete(fn) }
getSnapshot = () => this.snapshot
private emit(patch: Partial<PlayerSnapshot>) {
  this.snapshot = { ...this.snapshot, ...patch }   // new object each time
  this.listeners.forEach(fn => fn())
}
```

Call `emit(...)` in `play`, `pause`, `stop`, and `onended`. Then:

```ts
export function usePlayerState() {
	const p = usePlayer();
	return useSyncExternalStore(p.subscribe, p.getSnapshot, () => SERVER_SNAPSHOT);
}
```

Don't emit on `timeupdate` into the same snapshot, or every subscriber re-renders ~4×/sec.
Give progress its own hook (or read `audio.currentTime` in a `requestAnimationFrame` loop
inside the progress bar).

If you'd rather not hand-roll this, **Zustand** does the same thing in a few lines and can
hold the `Player` instance alongside the state.

### 3. Put a persistent player bar in the layout

Render a `<PlayerBar />` in `(app)/layout.tsx` next to `children`. It uses
`usePlayerState()` for title/artist/cover and `usePlayer()` for the play/pause buttons. It stays
mounted while pages change underneath it.

### 4. Pages just consume it

Remove `useState<Player>` / `new Player()` from both pages and replace them with
`const player = usePlayer()`. Then you can also drop the `player &&` render guards.

## Things that will catch you out

- **Use `<Link>` / `router.push`, not `<a href>`.** A plain anchor does a full reload, which
  wipes all JS state and stops the audio. No global-state pattern survives that.
- A hard refresh still resets everything. If you want "resume where I left off", store
  `{ trackId, position }` in `localStorage` and restore it on startup. Don't autoplay, because browsers
  block it.
- Errors: `playError` is per-page now. Either move it into the snapshot (`error?: string`)
  so the PlayerBar shows it, or keep the per-call `.catch`.
- `Track` is duplicated in both pages. Move it to `src/components/Track.tsx` and have it call
  `usePlayer()` itself instead of taking a `player` prop. That also lets it highlight
  the currently playing song via `usePlayerState().track?.id === track.id`.
- The album page's `.map` is missing a `key={song.id}`.
- If you later add a queue (next/prev), it belongs in the Player/store, not in a page.

## Files touched

- `src/lib/player/player.ts`: add subscribe/getSnapshot/emit
- `src/components/player/PlayerProvider.tsx` (new): context, `usePlayer`, `usePlayerState`
- `src/components/player/PlayerBar.tsx` (new)
- `src/components/Track.tsx` (new, deduped)
- `src/app/(app)/layout.tsx`: wrap with provider and render PlayerBar
- `src/app/(app)/page.tsx` and `src/app/(app)/album/[id]/page.tsx`: use `usePlayer()`

## Verification

`bun dev`, start a song on `/`, navigate to `/album/<id>` via a `<Link>`. Audio should keep
playing, the PlayerBar should still show the track, and pausing from the album page or from the OS
media keys should pause the same audio. Start a song from the album page and the first one should stop
(only one audio stream should show in the browser's media hub).
