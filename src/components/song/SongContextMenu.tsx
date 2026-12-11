"use client"

import ArtistsMenu from "@/components/artist/ArtistsMenu";
import { usePlayer } from "@/components/player/PlayerProvider";
import { trackArtists } from "@/lib/artists";
import { Track } from "@/lib/player/player.types";
import { useRouter } from "next/navigation";
import { KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Chevron, MENU_CLASS, MENU_ITEM_CLASS, SHEET_CLASS, clampToViewport, isSheetViewport, menuItems, navigateMenu } from "../menu";
import SongItem from "./SongItem";

type MenuEntry = { label: string, action?: () => void, opensArtists?: boolean } | "divider"

type Position = { left: number, top: number } | "sheet"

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
    const [position, setPosition] = useState<Position | null>(null)
    // The open artists submenu; `focus`: move focus into it (keyboard/click), not on hover.
    const [artistsMenu, setArtistsMenu] = useState<{ anchor: HTMLElement, focus: boolean } | null>(null)
    const isSheet = position === "sheet"

    // Keep the latest onClose without re-running the listener effect.
    const onCloseRef = useRef(onClose)
    useEffect(() => { onCloseRef.current = onClose })

    const close = (restoreFocus = true) => {
        if (restoreFocus) returnFocusTo?.focus()
        onCloseRef.current()
    }

    const artists = trackArtists(track)
    const entries: MenuEntry[] = [
        { label: "Add to playlist" },
        { label: "Add to Liked Songs" },
        { label: "Add to Queue", action: player ? () => player.add(track) : undefined },
        "divider",
        artists.length > 1
            ? { label: "Go to artists", opensArtists: true }
            : { label: "Go to artist", action: () => router.push(`/artist/${artists[0]?.id ?? track.artist.id}`) },
        { label: "Go to album", action: () => router.push(`/album/${track.album.id}`) },
        { label: "View credits" },
        "divider",
        { label: "Copy id", action: () => { navigator.clipboard?.writeText(track.id).catch(() => { }) } },
    ]

    // Measure, then clamp/flip into the viewport before paint.
    useLayoutEffect(() => {
        const menu = menuRef.current
        if (!menu) return
        if (isSheetViewport()) {
            setPosition("sheet")
            return
        }
        const { width, height } = menu.getBoundingClientRect()
        const left = x + width > window.innerWidth - 8 ? x - width : x
        const top = y + height > window.innerHeight - 8 ? y - height : y
        setPosition(clampToViewport(left, top, width, height))
    }, [x, y])

    // Focus the first enabled item once positioned.
    useEffect(() => {
        if (position) menuItems(menuRef.current)[0]?.focus()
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

    function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
        if (navigateMenu(e, menuItems(menuRef.current))) return

        const active = document.activeElement as HTMLElement | null
        if (e.key === "ArrowRight" && active?.dataset.opensArtists !== undefined) {
            e.preventDefault()
            setArtistsMenu({ anchor: active, focus: true })
        } else if (e.key === "Escape" || e.key === "Tab") {
            e.preventDefault()
            e.stopPropagation()
            close()
        }
    }

    return createPortal(
        <div
            ref={menuRef}
            role="menu"
            aria-label={`Actions for ${track.name}`}
            onKeyDown={onKeyDown}
            onContextMenu={(e) => e.preventDefault()}
            style={isSheet
                ? undefined
                : {
                    left: position?.left ?? x,
                    top: position?.top ?? y,
                    visibility: position ? "visible" : "hidden",
                }}
            className={isSheet ? SHEET_CLASS : `${MENU_CLASS} min-w-52`}
        >
            <div className="sm:hidden"><SongItem track={track} index={0} hideIndex /></div>
            {entries.map((entry, i) => {
                if (entry === "divider")
                    return <div key={`divider-${i}`} role="separator" className="my-1 h-px bg-neutral-700" />
                if (entry.opensArtists) {
                    const open = !!artistsMenu
                    return <button
                        key={entry.label}
                        type="button"
                        role="menuitem"
                        aria-haspopup="menu"
                        aria-expanded={open}
                        data-opens-artists
                        onPointerEnter={(e) => {
                            if (!isSheet && e.pointerType === "mouse" && !open)
                                setArtistsMenu({ anchor: e.currentTarget, focus: false })
                        }}
                        onClick={(e) => setArtistsMenu({ anchor: e.currentTarget, focus: true })}
                        className={`${MENU_ITEM_CLASS} ${open && !isSheet ? "bg-neutral-800" : ""}`}
                    >
                        {entry.label}
                        <Chevron />
                    </button>
                }
                return <button
                    key={entry.label}
                    type="button"
                    role="menuitem"
                    disabled={!entry.action}
                    onPointerEnter={() => { if (!isSheet) setArtistsMenu(null) }}
                    onClick={() => {
                        entry.action?.()
                        close()
                    }}
                    className={MENU_ITEM_CLASS}
                >
                    {entry.label}
                </button>
            })}
            {artistsMenu && <ArtistsMenu
                // Remount when reopened by keyboard so it takes focus.
                key={String(artistsMenu.focus)}
                artists={artists}
                anchor={artistsMenu.anchor}
                placement="side"
                nested
                autoFocus={artistsMenu.focus}
                onClose={() => setArtistsMenu(null)}
                onSelect={() => close()}
            />}
        </div>,
        document.body
    )
}
