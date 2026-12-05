import type { KeyboardEvent } from "react"

export function moveListFocus(event: KeyboardEvent<HTMLElement>, selector: string, horizontal = false) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.nativeEvent.isComposing) return
  const previous = horizontal ? "ArrowLeft" : "ArrowUp"
  const next = horizontal ? "ArrowRight" : "ArrowDown"
  if (![previous, next, "Home", "End"].includes(event.key)) return

  const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>(selector))
  const index = buttons.findIndex((button) => button === event.target)
  if (index < 0) return
  const destination = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
    : index + (event.key === previous ? -1 : 1)
  event.preventDefault()
  const button = buttons[Math.min(buttons.length - 1, Math.max(0, destination))]
  button.focus()
  return button
}

export function submitOnShortcut(event: KeyboardEvent<HTMLFormElement>) {
  if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey) || event.nativeEvent.isComposing) return
  event.preventDefault()
  event.currentTarget.requestSubmit()
}
