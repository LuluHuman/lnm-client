"use client"

import { usePlayer } from "@/components/player/PlayerProvider";
import { Track } from "@/lib/player/player.types";
import { useRouter } from "next/navigation";
import { KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type MenuEntry = { label: string, action?: () => void } | "divider"

const VIEWPORT_MARGIN = 8

export default function SongContextMenu({ track, x, y, onClose, returnFocusTo }: {
    track: Track,
    x: number,
    y: number,
    onClose: () => void,
    returnFocusTo?: HTMLElement,
}) {
    const player = usePlayer()
    const router = useRouter()
    const menuRef = useRef<HTMLDivElement>(null)
    const [position, setPosition] = useState<{ left: number, top: number } | null>(null)

    // Keep the latest onClose without re-running the listener effect.
    const onCloseRef = useRef(onClose)
    useEffect(() => { onCloseRef.current = onClose })

    const close = (restoreFocus = true) => {
        if (restoreFocus) returnFocusTo?.focus()
        onCloseRef.current()
    }

    const entries: MenuEntry[] = [
        { label: "Add to playlist" },
        { label: "Add to Liked Songs" },
        { label: "Add to Queue", action: player ? () => player.add(track) : undefined },
        "divider",
        { label: "Go to artist", action: () => router.push(`/artist/${track.artist.id}`) },
        { label: "Go to album", action: () => router.push(`/album/${track.album.id}`) },
        { label: "View credits" },
        "divider",
        { label: "Copy id", action: () => { navigator.clipboard?.writeText(track.id).catch(() => { }) } },
    ]

    // Measure, then clamp/flip into the viewport before paint.
    useLayoutEffect(() => {
        const menu = menuRef.current
        if (!menu) return
        const { width, height } = menu.getBoundingClientRect()
        const vw = window.innerWidth
        const vh = window.innerHeight

        let left = x + width > vw - VIEWPORT_MARGIN ? x - width : x
        let top = y + height > vh - VIEWPORT_MARGIN ? y - height : y
        left = Math.max(VIEWPORT_MARGIN, Math.min(left, vw - width - VIEWPORT_MARGIN))
        top = Math.max(VIEWPORT_MARGIN, Math.min(top, vh - height - VIEWPORT_MARGIN))
        setPosition({ left, top })
    }, [x, y])

    // Focus the first enabled item once positioned.
    useEffect(() => {
        if (position) getItems()[0]?.focus()
    }, [position])

    // Dismiss on outside click, scroll, resize and window blur.
    useEffect(() => {
        const onPointerDown = (e: PointerEvent) => {
            if (!menuRef.current?.contains(e.target as Node)) close(false)
        }
        const onScroll = (e: Event) => {
            if (!menuRef.current?.contains(e.target as Node)) close(false)
        }
        const onDismiss = () => close(false)

        document.addEventListener("pointerdown", onPointerDown, true)
        document.addEventListener("scroll", onScroll, true)
        window.addEventListener("resize", onDismiss)
        window.addEventListener("blur", onDismiss)
        return () => {
            document.removeEventListener("pointerdown", onPointerDown, true)
            document.removeEventListener("scroll", onScroll, true)
            window.removeEventListener("resize", onDismiss)
            window.removeEventListener("blur", onDismiss)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    function getItems() {
        return Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]:not(:disabled)") ?? [])
    }

    function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
        const items = getItems()
        const current = items.indexOf(document.activeElement as HTMLButtonElement)
        const focusAt = (i: number) => items[(i + items.length) % items.length]?.focus()

        switch (e.key) {
            case "ArrowDown": e.preventDefault(); focusAt(current + 1); break
            case "ArrowUp": e.preventDefault(); focusAt(current < 0 ? -1 : current - 1); break
            case "Home": e.preventDefault(); focusAt(0); break
            case "End": e.preventDefault(); focusAt(-1); break
            case "Escape": e.preventDefault(); e.stopPropagation(); close(); break
            case "Tab": e.preventDefault(); close(); break
        }
    }

    return createPortal(
        <div
            ref={menuRef}
            role="menu"
            aria-label={`Actions for ${track.name}`}
            onKeyDown={onKeyDown}
            onContextMenu={(e) => e.preventDefault()}
            style={{
                left: position?.left ?? x,
                top: position?.top ?? y,
                visibility: position ? "visible" : "hidden",
            }}
            className="fixed z-50 min-w-52 rounded-md bg-neutral-900 p-1 shadow-xl ring-1 ring-neutral-700"
        >
            {entries.map((entry, i) => entry === "divider"
                ? <div key={`divider-${i}`} role="separator" className="my-1 h-px bg-neutral-700" />
                : <button
                    key={entry.label}
                    type="button"
                    role="menuitem"
                    disabled={!entry.action}
                    onClick={() => {
                        entry.action?.()
                        close()
                    }}
                    className="block w-full rounded px-3 py-2 text-left text-sm outline-none transition-colors hover:bg-neutral-800 focus:bg-neutral-800 disabled:cursor-default disabled:text-neutral-500 disabled:hover:bg-transparent"
                >
                    {entry.label}
                </button>
            )}
        </div>,
        document.body
    )
}
