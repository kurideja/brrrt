import type { CSSProperties } from "react"
import type { NodeHighlight, NodeSprite } from "@/db/notebook"
import type { Point } from "./Terrain"

type ColorScheme = "light" | "dark"
type SpriteRole = "clip" | "note"
type AtlasSprite = { title: string; image: string }
type ToDoArea = { origin: Point; columns: number }
type UiColors = Partial<Record<"accent" | "primary" | "primary-hover" | "on-primary" | "active" | "active-edge" | "panel" | "surface" | "ink" | "muted" | "line" | "edge" | "hover", string>>

type AtlasConfig = {
  id: string
  title: string
  default?: boolean
  surround: Record<ColorScheme, string>
  highlights: [string, string, string]
  ui?: Partial<Record<ColorScheme, UiColors>>
  spriteTitles?: Partial<Record<SpriteRole, [string, string, string]>>
  tasks?: ToDoArea
}

export type Atlas = {
  id: string
  title: string
  terrain: string
  sprites: Record<"task" | "beacon", string> & Record<SpriteRole, Record<NodeSprite, AtlasSprite>>
  highlights: Record<NodeHighlight, string>
  surround: AtlasConfig["surround"]
  ui: AtlasConfig["ui"]
  tasks: ToDoArea
}

declare const __BRRRT_ATLASES__: AtlasConfig[]

function loadAtlas(config: AtlasConfig): Atlas {
  const { id, title, surround, ui, highlights, spriteTitles, tasks } = config
  const directory = `../assets/atlas/${id}`
  const variants = (role: SpriteRole) => {
    const [standard, alternate, compact] = spriteTitles?.[role] ?? ["Variant 1", "Variant 2", "Variant 3"]
    return {
      standard: { title: standard, image: `${directory}/${role}.webp` },
      alternate: { title: alternate, image: `${directory}/${role}-alternate.webp` },
      compact: { title: compact, image: `${directory}/${role}-compact.webp` },
    }
  }
  return {
    id, title, surround, ui,
    terrain: `${directory}/terrain.webp`,
    sprites: {
      clip: variants("clip"),
      note: variants("note"),
      task: `${directory}/task.webp`,
      beacon: `${directory}/beacon.webp`,
    },
    highlights: { 1: highlights[0], 2: highlights[1], 3: highlights[2] },
    tasks: tasks ?? { origin: { x: -490, y: 295 }, columns: 3 },
  }
}

export const atlases = __BRRRT_ATLASES__.map(loadAtlas)
const defaultConfig = __BRRRT_ATLASES__.find((config) => config.default)
const defaultAtlas = atlases.find(({ id }) => id === defaultConfig?.id) ?? atlases[0]

export function atlasUiStyle(atlas: Atlas, scheme: ColorScheme) {
  return Object.fromEntries(Object.entries(atlas.ui?.[scheme] ?? {}).map(([token, value]) => [`--${token}`, value])) as CSSProperties
}

export const atlasKey = "brrrt-atlas"

export function getAtlas(id: string | null): Atlas {
  return atlases.find((atlas) => atlas.id === id) ?? defaultAtlas
}

export function savedAtlas(): Atlas {
  try { return getAtlas(localStorage.getItem(atlasKey)) }
  catch { return defaultAtlas }
}
