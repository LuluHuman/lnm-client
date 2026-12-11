import { describe, expect, test } from "bun:test"
import Queue from "./queue"
import { Track } from "./player.types"

// Only the fields the queue looks at matter; the cast keeps fixtures short.
const t = (id: string) => ({ id, name: id }) as unknown as Track

describe("Queue.add", () => {
    test("default (end-queue) keeps insertion order", () => {
        const q = new Queue()
        q.add(t("a"))
        q.add(t("b"))
        expect(q.tracks.map(x => x.id)).toEqual(["a", "b"])
    })

    test("next jumps ahead of earlier queued tracks", () => {
        const q = new Queue()
        q.add(t("a"))
        q.add(t("b"), { position: "next" })
        expect(q.tracks.map(x => x.id)).toEqual(["b", "a"])
    })

    test("numeric position is relative and clamped", () => {
        const q = new Queue()
        q.add(t("a")); q.add(t("b"))
        q.add(t("c"), { position: 1 })
        q.add(t("d"), { position: 99 })
        q.add(t("e"), { position: -5 })
        expect(q.tracks.map(x => x.id)).toEqual(["e", "a", "c", "b", "d"])
    })

    test("every entry gets a unique uid, provider queue, and bumps revision", () => {
        const q = new Queue()
        const a = q.add(t("x"))
        const b = q.add(t("x"))
        expect(a.uid).not.toBe(b.uid)
        expect(a.provider).toBe("queue")
        expect(q.revision).toBe(2)
    })
})

const album = { id: "al1", type: "album", name: "Album" } as const
const ids = (xs: readonly { id: string }[]) => xs.map(x => x.id)
const albumTracks = ["1", "2", "3", "4", "5"].map(t)

describe("Queue.load", () => {
    test("starting at track 3 splits previous / current / upcoming", () => {
        const q = new Queue({ context: album, tracks: albumTracks, startIndex: 2 })
        expect(q.current?.id).toBe("3")
        expect(q.index).toBe(2)
        expect(ids(q.previous)).toEqual(["1", "2"])
        expect(ids(q.upcoming)).toEqual(["4", "5"])
        expect(q.context).toEqual(album)
    })

    test("context tracks get uids and provider context", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        expect(q.tracks.every(x => x.provider === "context")).toBe(true)
        expect(new Set(q.tracks.map(x => x.uid)).size).toBe(5)
        expect(q.pointer).toBe(q.tracks[0].uid)
    })

    test("pending queued tracks survive a reload, right after current", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        q.add(t("q1")); q.add(t("q2"))
        q.load(album, ["a", "b", "c"].map(t), 1)
        expect(ids(q.tracks)).toEqual(["a", "b", "q1", "q2", "c"])
        expect(q.current?.id).toBe("b")
    })

    test("an existing upcoming queued track appears once after reload", () => {
        const q = new Queue()
        q.add(t("q1"))
        q.load(album, albumTracks, 0)
        q.load(album, albumTracks, 3)
        expect(ids(q.tracks)).toEqual(["1", "2", "3", "4", "q1", "5"])
    })

    test("queued tracks already played (in history) do not survive a reload", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        q.add(t("q1")); q.add(t("q2"))
        q.next()                                 // q1 now current
        q.next()                                 // q2 now current, q1 in history
        q.load(album, ["a", "b"].map(t), 0)
        expect(ids(q.tracks)).toEqual(["a", "b"])
    })

    test("empty context keeps pending queue and has no current", () => {
        const q = new Queue()
        q.add(t("q1"))
        q.load(album, [], 0)
        expect(q.current).toBeNull()
        expect(q.index).toBe(-1)
        expect(ids(q.upcoming)).toEqual(["q1"])
    })

    test("out-of-range startIndex throws and leaves the queue untouched", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        const rev = q.revision
        expect(() => q.load(album, albumTracks, 5)).toThrow(RangeError)
        expect(() => q.load(album, albumTracks, -1)).toThrow(RangeError)
        expect(q.revision).toBe(rev)
        expect(q.current?.id).toBe("1")
    })

    test("load bumps revision once", () => {
        const q = new Queue()
        q.load(album, albumTracks, 0)
        expect(q.revision).toBe(1)
    })
})

describe("Queue navigation", () => {
    test("next walks forward and returns null at the end", () => {
        const q = new Queue({ context: album, tracks: albumTracks, startIndex: 3 })
        expect(q.next()?.id).toBe("5")
        const rev = q.revision
        expect(q.next()).toBeNull()
        expect(q.current?.id).toBe("5")          // pointer stays on the last track
        expect(q.revision).toBe(rev)             // no-op does not bump
    })

    test("next plays queued tracks before the rest of the context", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        q.add(t("q1"))
        expect(q.next()?.id).toBe("q1")
        expect(q.next()?.id).toBe("2")
    })

    test("next with nothing current starts at the first entry", () => {
        const q = new Queue()
        q.add(t("q1"))
        expect(q.current).toBeNull()
        expect(q.next()?.id).toBe("q1")
        expect(q.next()).toBeNull()
    })

    test("with repeat off, auto makes no difference", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        expect(q.next({ auto: true })?.id).toBe("2")
        expect(q.next({ auto: false })?.id).toBe("3")
    })

    test("prev walks back and returns null at the start", () => {
        const q = new Queue({ context: album, tracks: albumTracks, startIndex: 1 })
        expect(q.prev()?.id).toBe("1")
        const rev = q.revision
        expect(q.prev()).toBeNull()
        expect(q.current?.id).toBe("1")
        expect(q.revision).toBe(rev)
    })

    test("prev returns to a queued track that already played", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        q.add(t("q1"))
        q.next(); q.next()                       // q1 -> 2
        expect(q.prev()?.id).toBe("q1")
    })

    test("next and prev on an empty queue return null", () => {
        const q = new Queue()
        expect(q.next()).toBeNull()
        expect(q.prev()).toBeNull()
        expect(q.revision).toBe(0)
    })

    test("jump works forward and backward; skipped entries become history", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        q.add(t("q1"))
        const four = q.tracks.find(x => x.id === "4")!
        expect(q.jump(four.uid)?.id).toBe("4")
        expect(ids(q.previous)).toEqual(["1", "q1", "2", "3"])
        const one = q.tracks[0]
        expect(q.jump(one.uid)?.id).toBe("1")
        expect(ids(q.upcoming)).toEqual(["q1", "2", "3", "4", "5"])
    })

    test("jump to an unknown uid returns null; to the current one is a no-op", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        const rev = q.revision
        expect(q.jump("nope")).toBeNull()
        expect(q.jump(q.pointer!)?.id).toBe("1")
        expect(q.revision).toBe(rev)
    })

    test("add after moving counts from the new current track", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        q.next(); q.next()                       // current = 3
        q.add(t("q1"), { position: "next" })
        expect(ids(q.upcoming)).toEqual(["q1", "4", "5"])
    })
})

describe("Queue editing", () => {
    const uidOf = (q: Queue, id: string) => q.tracks.find(x => x.id === id)!.uid

    test("two end-queue adds keep their order, ahead of the context", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        q.add(t("q1")); q.add(t("q2"))
        expect(ids(q.upcoming)).toEqual(["q1", "q2", "2", "3", "4", "5"])
    })

    test("next jumps ahead of earlier end-queue adds", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        q.add(t("q1")); q.add(t("q2"))
        q.add(t("n"), { position: "next" })
        expect(ids(q.upcoming)).toEqual(["n", "q1", "q2", "2", "3", "4", "5"])
    })

    test("end appends after the context", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        q.add(t("e"), { position: "end" })
        expect(ids(q.upcoming)).toEqual(["2", "3", "4", "5", "e"])
    })

    test("adding an array inserts all in order with one revision bump", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        q.add(t("q1"))
        const rev = q.revision
        const added = q.add(["a", "b", "c"].map(t))
        expect(added).toHaveLength(3)
        expect(added.every(x => x.provider === "queue")).toBe(true)
        expect(ids(q.upcoming)).toEqual(["q1", "a", "b", "c", "2", "3", "4", "5"])
        expect(q.revision).toBe(rev + 1)
    })

    test("adding an empty array is a no-op", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        const rev = q.revision
        expect(q.add([])).toEqual([])
        expect(q.revision).toBe(rev)
    })

    test("remove drops an entry from upcoming or history", () => {
        const q = new Queue({ context: album, tracks: albumTracks, startIndex: 2 })
        expect(q.remove(uidOf(q, "4"))).toBe(true)
        expect(q.remove(uidOf(q, "1"))).toBe(true)
        expect(ids(q.tracks)).toEqual(["2", "3", "5"])
        expect(q.current?.id).toBe("3")
    })

    test("removing the current track or an unknown uid is rejected", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        const rev = q.revision
        expect(q.remove(q.pointer!)).toBe(false)
        expect(q.remove("nope")).toBe(false)
        expect(q.tracks).toHaveLength(5)
        expect(q.revision).toBe(rev)
    })

    test("move puts a queued song after a later context track", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        const q1 = q.add(t("q1"))                // upcoming: q1 2 3 4 5
        expect(q.move(q1.uid, 3)).toBe(true)     // after track 4
        expect(ids(q.upcoming)).toEqual(["2", "3", "4", "q1", "5"])
    })

    test("move reorders context entries and clamps the index", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        expect(q.move(uidOf(q, "5"), 0)).toBe(true)
        expect(ids(q.upcoming)).toEqual(["5", "2", "3", "4"])
        expect(q.move(uidOf(q, "5"), 99)).toBe(true)
        expect(ids(q.upcoming)).toEqual(["2", "3", "4", "5"])
        expect(q.move(uidOf(q, "3"), -4)).toBe(true)
        expect(ids(q.upcoming)).toEqual(["3", "2", "4", "5"])
    })

    test("moving the current track or history is rejected", () => {
        const q = new Queue({ context: album, tracks: albumTracks, startIndex: 2 })
        const rev = q.revision
        expect(q.move(q.pointer!, 0)).toBe(false)
        expect(q.move(uidOf(q, "1"), 0)).toBe(false)
        expect(q.move("nope", 0)).toBe(false)
        expect(ids(q.tracks)).toEqual(["1", "2", "3", "4", "5"])
        expect(q.revision).toBe(rev)
    })

    test("moving to the slot it already holds does not bump", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        const rev = q.revision
        expect(q.move(uidOf(q, "3"), 1)).toBe(true)
        expect(q.revision).toBe(rev)
    })

    test("move works when nothing is current", () => {
        const q = new Queue()
        q.add(["a", "b", "c"].map(t))
        expect(q.move(uidOf(q, "c"), 0)).toBe(true)
        expect(ids(q.tracks)).toEqual(["c", "a", "b"])
    })

    test("clear queue removes only upcoming queued entries", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        q.add(t("played"))
        q.next(); q.next()                       // played -> 2; "played" is history
        q.add(t("q1")); q.add(t("q2"), { position: "end" })
        expect(q.clear("queue")).toBe(2)
        expect(ids(q.tracks)).toEqual(["1", "played", "2", "3", "4", "5"])
        expect(q.current?.id).toBe("2")
    })

    test("clear upcoming removes everything after the current track", () => {
        const q = new Queue({ context: album, tracks: albumTracks, startIndex: 1 })
        q.add(t("q1"))
        expect(q.clear("upcoming")).toBe(4)
        expect(ids(q.tracks)).toEqual(["1", "2"])
        expect(q.current?.id).toBe("2")
        expect(q.next()).toBeNull()
    })

    test("clear with nothing to remove does not bump", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        const rev = q.revision
        expect(q.clear("queue")).toBe(0)
        expect(q.revision).toBe(rev)
    })
})

describe("Queue repeat", () => {
    const atEnd = () => new Queue({ context: album, tracks: albumTracks, startIndex: 4 })

    test("setRepeat switches modes; the two flags are never both on", () => {
        const q = new Queue()
        expect(q.repeat).toBe("off")
        q.setRepeat("context")
        expect(q.options).toMatchObject({ repeating_context: true, repeating_track: false })
        q.setRepeat("track")
        expect(q.options).toMatchObject({ repeating_context: false, repeating_track: true })
        expect(q.repeat).toBe("track")
        q.setRepeat("off")
        expect(q.options).toMatchObject({ repeating_context: false, repeating_track: false })
    })

    test("setRepeat bumps only when the mode changes", () => {
        const q = new Queue()
        q.setRepeat("context")
        expect(q.revision).toBe(1)
        q.setRepeat("context")
        expect(q.revision).toBe(1)
    })

    for (const auto of [true, false]) {
        test(`repeat off, auto=${auto}: end of list returns null`, () => {
            const q = atEnd()
            expect(q.next({ auto })).toBeNull()
            expect(q.current?.id).toBe("5")
        })

        test(`repeat context, auto=${auto}: end of list wraps to the first track`, () => {
            const q = atEnd()
            q.setRepeat("context")
            expect(q.next({ auto })?.id).toBe("1")
            expect(q.index).toBe(0)
            expect(ids(q.upcoming)).toEqual(["2", "3", "4", "5"])
        })
    }

    test("repeat track, auto: returns the same track, pointer unchanged, revision bumped", () => {
        const q = new Queue({ context: album, tracks: albumTracks, startIndex: 1 })
        q.setRepeat("track")
        const { pointer, revision } = q
        expect(q.next({ auto: true })?.id).toBe("2")
        expect(q.pointer).toBe(pointer)
        expect(q.revision).toBe(revision + 1)
    })

    test("repeat track, auto at the end of the list still repeats", () => {
        const q = atEnd()
        q.setRepeat("track")
        expect(q.next({ auto: true })?.id).toBe("5")
    })

    test("repeat track, manual Next moves on, and returns null at the end", () => {
        const q = new Queue({ context: album, tracks: albumTracks, startIndex: 3 })
        q.setRepeat("track")
        expect(q.next({ auto: false })?.id).toBe("5")
        expect(q.next({ auto: false })).toBeNull()
        expect(q.next()).toBeNull()              // default is manual
        expect(q.current?.id).toBe("5")
    })

    test("wrapping drops queued entries that already played", () => {
        const q = new Queue({ context: album, tracks: albumTracks, startIndex: 3 })
        q.add(t("q1"))                           // 4 q1 5
        q.add(t("q2"), { position: "end" })      // 4 q1 5 q2
        q.setRepeat("context")
        q.next(); q.next(); q.next()             // q1, 5, q2
        expect(q.next({ auto: true })?.id).toBe("1")
        expect(ids(q.tracks)).toEqual(["1", "2", "3", "4", "5"])
        expect(q.tracks.every(x => x.provider === "context")).toBe(true)
    })

    test("wrapping restores the original context order after a move", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        q.move(q.tracks.find(x => x.id === "5")!.uid, 0) // 1 | 5 2 3 4
        q.setRepeat("context")
        q.jump(q.tracks[4].uid)                  // at the end ("4")
        q.next()
        expect(ids(q.tracks)).toEqual(["1", "2", "3", "4", "5"])
    })

    test("wrapping skips context tracks that were removed", () => {
        const q = atEnd()
        q.remove(q.tracks[1].uid)                // drop "2"
        q.setRepeat("context")
        expect(q.next()?.id).toBe("1")
        expect(ids(q.tracks)).toEqual(["1", "3", "4", "5"])
    })

    test("repeat context with no context entries returns null", () => {
        const q = new Queue()
        q.add(t("q1"))
        q.next()                                 // q1 current
        q.setRepeat("context")
        const rev = q.revision
        expect(q.next({ auto: true })).toBeNull()
        expect(q.current?.id).toBe("q1")
        expect(q.revision).toBe(rev)
    })

    test("a single-track context repeats with repeat context", () => {
        const q = new Queue({ context: album, tracks: [t("only")] })
        q.setRepeat("context")
        expect(q.next({ auto: true })?.id).toBe("only")
        expect(q.next({ auto: false })?.id).toBe("only")
    })
})

/** Small seeded PRNG (mulberry32) so shuffle tests are deterministic. */
function seeded(seed: number) {
    return () => {
        seed = (seed + 0x6d2b79f5) | 0
        let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
        x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
        return ((x ^ (x >>> 14)) >>> 0) / 4294967296
    }
}

describe("Queue shuffle", () => {
    const eight = ["1", "2", "3", "4", "5", "6", "7", "8"].map(t)
    const make = (seed = 1, startIndex = 0) =>
        new Queue({ context: album, tracks: eight, startIndex }, seeded(seed))
    const sorted = (xs: string[]) => [...xs].sort()
    /** The id of the entry directly before `id` in play order. */
    const before = (q: Queue, id: string) => q.tracks[q.tracks.findIndex(x => x.id === id) - 1]?.id

    test("same seed gives the same order; the order actually changes", () => {
        const a = make(7); a.setShuffle(true)
        const b = make(7); b.setShuffle(true)
        expect(ids(a.upcoming)).toEqual(ids(b.upcoming))
        expect(ids(a.upcoming)).not.toEqual(["2", "3", "4", "5", "6", "7", "8"])
    })

    test("shuffle on keeps history and current, and permutes upcoming", () => {
        const q = make(1, 2)
        q.setShuffle(true)
        expect(ids(q.previous)).toEqual(["1", "2"])
        expect(q.current?.id).toBe("3")
        expect(sorted(ids(q.upcoming))).toEqual(["4", "5", "6", "7", "8"])
        expect(q.options.shuffling).toBe(true)
    })

    test("setShuffle bumps once per change and is a no-op when unchanged", () => {
        const q = make()
        const rev = q.revision
        q.setShuffle(false)
        expect(q.revision).toBe(rev)
        q.setShuffle(true)
        expect(q.revision).toBe(rev + 1)
        q.setShuffle(true)
        expect(q.revision).toBe(rev + 1)
    })

    for (const seed of [1, 2, 3, 4, 5]) {
        test(`seed ${seed}: queued entries stay attached through shuffle on and off`, () => {
            const q = make(seed)
            q.add(t("lead"))                     // straight after current: never moves
            q.add(t("after4"), { position: 3 })  // 1 | lead 2 3 after4 4 ... -> attached to "3"
            q.move(q.tracks.find(x => x.id === "after4")!.uid, 4) // now after "4"
            q.add(t("after4b"), { position: 5 }) // chained after "after4"

            q.setShuffle(true)
            expect(q.upcoming[0].id).toBe("lead")
            expect(before(q, "after4")).toBe("4")
            expect(before(q, "after4b")).toBe("after4")

            q.setShuffle(false)
            expect(q.upcoming[0].id).toBe("lead")
            expect(before(q, "after4")).toBe("4")
            expect(before(q, "after4b")).toBe("after4")
        })

        test(`seed ${seed}: unshuffle continues from the current track's original position`, () => {
            const q = make(seed, 2)              // current = 3
            q.setShuffle(true)
            q.next(); q.next()                   // two shuffled tracks played
            const played = new Set(ids(q.previous).concat(q.current!.id))
            const cur = Number(q.current!.id)

            q.setShuffle(false)
            const unplayed = ids(eight).filter(id => !played.has(id))
            expect(ids(q.upcoming)).toEqual([
                ...unplayed.filter(id => Number(id) > cur),
                ...unplayed.filter(id => Number(id) < cur),
            ])
        })
    }

    test("unshuffle with no shuffle in between restores the plain order", () => {
        const q = make(3, 2)
        q.setShuffle(true)
        q.setShuffle(false)
        expect(ids(q.tracks)).toEqual(ids(eight))
    })

    test("unshuffle while a queued track is current anchors on the last context track", () => {
        const q = make(4)                        // current = 1
        q.setShuffle(true)
        const firstShuffled = q.upcoming[0].id
        q.next()                                 // a shuffled context track
        q.add(t("q1"), { position: "next" })
        q.next()                                 // q1 is current
        q.setShuffle(false)

        const anchor = Number(firstShuffled)
        const unplayed = ids(eight).filter(id => id !== "1" && id !== firstShuffled)
        expect(ids(q.upcoming)).toEqual([
            ...unplayed.filter(id => Number(id) > anchor),
            ...unplayed.filter(id => Number(id) < anchor),
        ])
    })

    test("load with shuffle on: start track first, everything else after it shuffled", () => {
        const q = new Queue(undefined, seeded(9))
        q.add(t("q1"))
        q.setShuffle(true)
        q.load(album, eight, 4)
        expect(q.current?.id).toBe("5")
        expect(q.previous).toHaveLength(0)
        expect(q.upcoming[0].id).toBe("q1")      // pending queue survives, right after current
        expect(sorted(ids(q.upcoming.slice(1)))).toEqual(["1", "2", "3", "4", "6", "7", "8"])
    })

    test("load with shuffle on, then off, plays the rest of the album in order", () => {
        const q = new Queue(undefined, seeded(2))
        q.setShuffle(true)
        q.load(album, eight, 4)
        q.setShuffle(false)
        expect(ids(q.upcoming)).toEqual(["6", "7", "8", "1", "2", "3", "4"])
    })

    test("repeat context with shuffle on reshuffles the whole context and drops queued entries", () => {
        const q = make(6)
        q.setShuffle(true)
        q.setRepeat("context")
        q.add(t("q1"), { position: "end" })
        while (q.index < q.tracks.length - 1) q.next()
        const wrapped = q.next({ auto: true })
        expect(wrapped).not.toBeNull()
        expect(q.index).toBe(0)
        expect(q.tracks.every(x => x.provider === "context")).toBe(true)
        expect(sorted(ids(q.tracks))).toEqual(ids(eight))
    })

    test("repeat context with shuffle off still wraps in original order after shuffling", () => {
        const q = make(5)
        q.setShuffle(true)
        q.setShuffle(false)
        q.setShuffle(true)                       // scramble again, then turn off at the end
        q.setRepeat("context")
        while (q.index < q.tracks.length - 1) q.next()
        q.setShuffle(false)
        q.next({ auto: true })
        expect(ids(q.tracks)).toEqual(ids(eight))
    })
})

describe("Queue.snapshot", () => {
    test("splits history, current and upcoming, with counts and revision", () => {
        const q = new Queue({ context: album, tracks: albumTracks, startIndex: 2 })
        q.add(t("q1"))
        const s = q.snapshot()
        expect(ids(s.prev_tracks)).toEqual(["1", "2"])
        expect(s.current?.id).toBe("3")
        expect(ids(s.next_tracks)).toEqual(["q1", "4", "5"])
        expect(s.prev_count).toBe(2)
        expect(s.next_count).toBe(3)
        expect(s.queue_revision).toBe(q.revision)
        expect(s.context).toEqual(album)
        expect(s.options).toEqual(q.options)
    })

    test("limit keeps the entries closest to the current track", () => {
        const many = Array.from({ length: 20 }, (_, i) => t(String(i)))
        const q = new Queue({ context: album, tracks: many, startIndex: 10 })
        const s = q.snapshot(3)
        expect(ids(s.prev_tracks)).toEqual(["7", "8", "9"])
        expect(ids(s.next_tracks)).toEqual(["11", "12", "13"])
        expect(s.prev_count).toBe(10)
        expect(s.next_count).toBe(9)
    })

    test("limit 0 gives empty lists but real counts", () => {
        const q = new Queue({ context: album, tracks: albumTracks, startIndex: 2 })
        const s = q.snapshot(0)
        expect(s.prev_tracks).toEqual([])
        expect(s.next_tracks).toEqual([])
        expect([s.prev_count, s.next_count]).toEqual([2, 2])
    })

    test("empty queue", () => {
        const s = new Queue().snapshot()
        expect(s).toMatchObject({ prev_tracks: [], next_tracks: [], current: null, prev_count: 0, next_count: 0, context: null })
    })

    test("nothing current: everything is upcoming", () => {
        const q = new Queue()
        q.add(["a", "b"].map(t))
        const s = q.snapshot()
        expect(s.current).toBeNull()
        expect(ids(s.next_tracks)).toEqual(["a", "b"])
        expect(s.prev_count).toBe(0)
    })

    test("each snapshot has new arrays and objects; entries are shared", () => {
        const q = new Queue({ context: album, tracks: albumTracks, startIndex: 1 })
        const a = q.snapshot(), b = q.snapshot()
        expect(a.next_tracks).not.toBe(b.next_tracks)
        expect(a.prev_tracks).not.toBe(b.prev_tracks)
        expect(a.options).not.toBe(b.options)
        expect(a.context).not.toBe(b.context)
        expect(a.next_tracks[0]).toBe(b.next_tracks[0])
    })

    test("an old snapshot does not change when the queue does", () => {
        const q = new Queue({ context: album, tracks: albumTracks })
        const s = q.snapshot()
        q.add(t("q1"), { position: "next" })
        q.setShuffle(true)
        q.next()
        expect(ids(s.next_tracks)).toEqual(["2", "3", "4", "5"])
        expect(s.current?.id).toBe("1")
        expect(s.options.shuffling).toBe(false)
        expect(s.queue_revision).toBeLessThan(q.revision)
    })
})
