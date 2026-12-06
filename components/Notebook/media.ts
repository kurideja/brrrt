import { readMedia, type Clip, type Media } from "@/db/notebook"

export type Capture = { clip: Clip; media?: Media }

export function webLink(value: string) {
  if (!/^https?:\/\/[^\s]+$/i.test(value.trim())) return undefined
  try {
    const url = new URL(value.trim())
    if (url.protocol === "https:" || url.protocol === "http:") return url
  } catch {
    return undefined
  }
}

export function isSensitiveText(content: string) {
  return /^(?:(?:\d[ -]?){12,19}|\d{3}-\d{2}-\d{4})$/.test(content.trim())
}

export function textCapture(content: string): Capture {
  const masked = isSensitiveText(content)
  return { clip: { id: crypto.randomUUID(), title: "", content, kind: "text", created: Date.now(), masked } }
}

function png(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Image encoding failed")), "image/png")
  })
}

async function drawImage(blob: Blob, max = Infinity) {
  const url = URL.createObjectURL(blob)
  try {
    const image = new window.Image()
    image.src = url
    await image.decode()
    const scale = Math.min(1, max / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext("2d")
    if (!context) throw new Error("Cannot render image")
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await png(canvas)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function thumbnail(blob: Blob) {
  return drawImage(blob, 160)
}

export async function mediaCapture(original: Blob, title: string): Promise<Capture | undefined> {
  const kind = original.type.startsWith("image/") ? "image" : original.type.startsWith("audio/") ? "audio" : undefined
  if (!kind) return
  const id = crypto.randomUUID()
  const preview = kind === "image" ? await thumbnail(original).catch(() => undefined) : undefined
  return { clip: { id, title, kind, created: Date.now() }, media: { id, original, thumbnail: preview } }
}

export function copyClip(clip: Clip) {
  if (clip.kind === "text") return navigator.clipboard.writeText(clip.content ?? "")
  if (clip.kind !== "image") throw new Error("Audio clips can be downloaded.")
  // Request the clipboard write during the click, and resolve the local payload afterward.
  return navigator.clipboard.write([new ClipboardItem({
    "image/png": readMedia(clip.id).then((media) => {
      if (!media) throw new Error("Image is unavailable")
      return media.original.type === "image/png" ? media.original : drawImage(media.original)
    }),
  })])
}

export async function downloadClip(clip: Clip) {
  const blob = clip.kind === "text"
    ? new Blob([clip.content ?? ""], { type: "text/plain" })
    : (await readMedia(clip.id))?.original
  if (!blob) throw new Error("File is unavailable")
  const subtype = blob.type.split("/")[1]?.split(/[+;]/)[0] || "bin"
  const extension = subtype === "plain" ? "txt" : subtype === "mpeg" ? "mp3" : subtype
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = clip.title || `clip.${extension}`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
