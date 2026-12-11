"use client"

import { ArtistRef, artistCover } from "@/lib/artists";
import Link from "next/link";
import { KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Chevron, MENU_CLASS, MENU_ITEM_CLASS, SHEET_CLASS, clampToViewport, isSheetViewport, menuItems, navigateMenu } from "../menu";

const ICON_SIZE = 20

type Position = { left: number, top: number } | "sheet"

/**
 * A menu listing artists, each linking to its page. Placed beside (`side`) or
 * under (`below`) the anchor; below Tailwind's `sm` it is a bottom sheet instead.
 */
export default function ArtistsMenu({ artists, anchor, placement, onClose, onSelect, autoFocus = true, nested = false, title = "Artists" }: {
    artists: ArtistRef[],
    anchor: HTMLElement,
    placement: "side" | "below",
    /** Close this menu only. */
    onClose: () => void,
    /** Called after an artist is picked; defaults to `onClose`. Use it to close a parent menu too. */
    onSelect?: () => void,
    /** Move focus into the menu when it opens (off for hover-opened submenus). */
    autoFocus?: boolean,
    /**
     * Rendered inside another menu's DOM (no portal), so that menu's outside-click
     * check still sees it. Unhandled keys such as Tab bubble up to the parent.
     */
    nested?: boolean,
    title?: string,
}) {
    const menuRef = useRef<HTMLDivElement>(null)
    const [position, setPosition] = useState<Position | null>(null)
    const isSheet = position === "sheet"

    // Keep the latest onClose without re-running the listener effect.
    const onCloseRef = useRef(onClose)
    useEffect(() => { onCloseRef.current = onClose })

    const closeAndRefocus = () => {
        anchor.focus()
        onClose()
    }

    // Measure, then place beside/below the anchor, flipping if it doesn't fit.
    useLayoutEffect(() => {
        const menu = menuRef.current
        if (!menu) return
        if (isSheetViewport()) {
            setPosition("sheet")
            return
        }
        const a = anchor.getBoundingClientRect()
        const { width, height } = menu.getBoundingClientRect()
        let left: number, top: number
        if (placement === "side") {
            // The anchor is a menu item inset 4px (p-1) from its menu's edge.
            left = a.right + 6
            if (left + width > window.innerWidth) left = a.left - width - 6
            top = a.top - 4
        } else {
            left = a.left
            top = a.bottom + 4
            if (top + height > window.innerHeight) top = a.top - height - 4
        }
        setPosition(clampToViewport(left, top, width, height))
    }, [anchor, placement])

    useEffect(() => {
        if (position && (autoFocus || position === "sheet")) menuItems(menuRef.current)[0]?.focus()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [position])

    // Dismiss on outside click, scroll, resize and window blur. The anchor is
    // left out so it can toggle the menu itself.
    useEffect(() => {
        const outside = (e: Event) => {
            const target = e.target as Node
            return !menuRef.current?.contains(target) && !anchor.contains(target)
        }
        const onPointerDown = (e: PointerEvent) => { if (outside(e)) onCloseRef.current() }
        const onScroll = (e: Event) => { if (!menuRef.current?.contains(e.target as Node)) onCloseRef.current() }
        const onDismiss = () => onCloseRef.current()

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
    }, [anchor])

    function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
        if (navigateMenu(e, menuItems(menuRef.current))) {
            e.stopPropagation()
        } else if (e.key === "Escape" || (e.key === "ArrowLeft" && placement === "side")) {
            e.preventDefault()
            e.stopPropagation()
            closeAndRefocus()
        } else if (e.key === "Tab" && !nested) {
            // Hand focus back to the anchor and let Tab carry on from there.
            closeAndRefocus()
        }
    }

    const menu = <div
        ref={menuRef}
        role="menu"
        aria-label={title}
        onKeyDown={onKeyDown}
        onContextMenu={(e) => e.preventDefault()}
        style={isSheet ? undefined : {
            left: position?.left ?? 0,
            top: position?.top ?? 0,
            visibility: position ? "visible" : "hidden",
        }}
        className={isSheet ? SHEET_CLASS : `${MENU_CLASS} max-h-[calc(100vh-1rem)] min-w-48 overflow-y-auto`}
    >
        {isSheet && <>
            <div className="flex items-center gap-2 px-1 pb-1">
                <button
                    type="button"
                    aria-label={nested ? "Back" : "Close"}
                    onClick={closeAndRefocus}
                    className="rounded p-2 text-neutral-400 outline-none transition-colors hover:bg-neutral-800 hover:text-white focus-visible:bg-neutral-800"
                >
                    <Chevron back />
                </button>
                <span className="text-sm font-semibold">{title}</span>
            </div>
            <div role="separator" className="my-1 h-px bg-neutral-700" />
        </>}
        {artists.map(artist => <Link
            key={artist.id}
            href={`/artist/${artist.id}`}
            role="menuitem"
            onClick={() => (onSelect ?? onClose)()}
            className={MENU_ITEM_CLASS}
        >
            <span className="inline-flex min-w-0 items-center gap-2">
                <img
                    // Request 2x for high-DPI screens.
                    src={artistCover(artist.id, ICON_SIZE * 2, artist.imageHash)}
                    alt=""
                    width={ICON_SIZE}
                    height={ICON_SIZE}
                    loading="lazy"
                    className="inline-block size-5 shrink-0 rounded-full bg-neutral-800 object-cover"
                />
                <span className="truncate">{artist.name}</span>
            </span>
        </Link>)}
    </div>

    return nested ? menu : createPortal(menu, document.body)
}
