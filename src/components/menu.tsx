import { KeyboardEvent } from "react";

// Shared pieces for the popup menus (song context menu, artists menu).

export const VIEWPORT_MARGIN = 8
// Below Tailwind's `sm` breakpoint menus become bottom sheets.
export const SHEET_QUERY = "(max-width: 639.98px)"

export const MENU_CLASS = "fixed z-50 rounded-md bg-neutral-900 p-1 shadow-xl ring-1 ring-neutral-700"
export const SHEET_CLASS = "fixed inset-x-0 bottom-0 z-50 max-h-[80vh] overflow-y-auto rounded-t-xl bg-neutral-900 p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-xl ring-1 ring-neutral-700"
export const MENU_ITEM_CLASS = "flex w-full items-center justify-between gap-4 rounded px-3 py-2 text-left text-sm outline-none transition-colors hover:bg-neutral-800 focus:bg-neutral-800 disabled:cursor-default disabled:text-neutral-500 disabled:hover:bg-transparent"

export function isSheetViewport() {
    return window.matchMedia(SHEET_QUERY).matches
}

/** The menu's own items: direct children only, so a nested menu's items are left out. */
export function menuItems(menu: HTMLElement | null) {
    return Array.from(menu?.querySelectorAll<HTMLElement>(":scope > [role=menuitem]:not(:disabled)") ?? [])
}

/** Keeps a box of the given size inside the viewport. */
export function clampToViewport(left: number, top: number, width: number, height: number) {
    return {
        left: Math.max(VIEWPORT_MARGIN, Math.min(left, window.innerWidth - width - VIEWPORT_MARGIN)),
        top: Math.max(VIEWPORT_MARGIN, Math.min(top, window.innerHeight - height - VIEWPORT_MARGIN)),
    }
}

/** Arrow/Home/End roving focus. Returns whether the key was handled. */
export function navigateMenu(e: KeyboardEvent, items: HTMLElement[]) {
    const current = items.indexOf(document.activeElement as HTMLElement)
    const focusAt = (i: number) => items[(i + items.length) % items.length]?.focus()

    switch (e.key) {
        case "ArrowDown": focusAt(current + 1); break
        case "ArrowUp": focusAt(current < 0 ? -1 : current - 1); break
        case "Home": focusAt(0); break
        case "End": focusAt(-1); break
        default: return false
    }
    e.preventDefault()
    return true
}

export function Chevron({ back }: { back?: boolean }) {
    return <svg viewBox="0 0 16 16" aria-hidden className={`size-3 shrink-0 fill-current ${back ? "rotate-180" : ""}`}>
        <path d="M5.5 2.5 11 8l-5.5 5.5-1-1L9 8 4.5 3.5z" />
    </svg>
}
