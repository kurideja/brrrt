import type { CSSProperties } from "react"
import type { NodeHighlight, NodeSprite } from "@/db/notebook"
import type { ColorScheme } from "@/lib/theme"
import type { Point } from "./Terrain"
type SpriteRole = "clip" | "note"
type AtlasSprite = { title: string; image: string }
type ToDoArea = { origin: Point; columns: number }
type PanoramaOverlay = Point & { file: string; width: number; height: number }
type DioramaArt = Partial<Record<ColorScheme, {
  board?: string
  workbench?: string
  boardMotion?: string
  workbenchMotion?: string
}>>
type UiColors = Partial<Record<"accent" | "primary" | "primary-hover" | "on-primary" | "active" | "active-edge" | "panel" | "surface" | "ink" | "muted" | "line" | "edge" | "hover", string>>

type AtlasConfig = {
  id: string
  title: string
  terrain?: string
  surfaceDetail?: string
  rockDetail?: string
  diorama?: boolean
  dioramaBackdrop?: string
  dioramaArt?: DioramaArt
  spriteAtlas?: string
  terrainOverview?: string
  panoramaOverlay?: PanoramaOverlay
  postcardFrame?: string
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
  surfaceDetail?: string
  rockDetail?: string
  diorama?: boolean
  dioramaBackdrop?: string
  dioramaArt?: DioramaArt
  terrainOverview?: string
  panoramaOverlay?: PanoramaOverlay
  postcardFrame?: string
  sprites: Record<"task" | "beacon", string> & Record<SpriteRole, Record<NodeSprite, AtlasSprite>>
  highlights: Record<NodeHighlight, string>
  surround: AtlasConfig["surround"]
  ui: AtlasConfig["ui"]
  tasks: ToDoArea & { spacing: number }
}

declare const __BRRRT_ATLASES__: AtlasConfig[]

function loadAtlas(config: AtlasConfig): Atlas {
  const { id, title, surround, ui, highlights, spriteTitles, tasks } = config
  const directory = `/assets/atlas/${id}`
  const spriteDirectory = `/assets/atlas/${config.spriteAtlas ?? id}`
  const variants = (role: SpriteRole) => {
    const [standard, alternate, compact] = spriteTitles?.[role] ?? ["Variant 1", "Variant 2", "Variant 3"]
    return {
      standard: { title: standard, image: `${spriteDirectory}/${role}.webp` },
      alternate: { title: alternate, image: `${spriteDirectory}/${role}-alternate.webp` },
      compact: { title: compact, image: `${spriteDirectory}/${role}-compact.webp` },
    }
  }
  return {
    id, title, surround, ui, diorama: config.diorama,
    dioramaBackdrop: config.dioramaBackdrop && `${directory}/${config.dioramaBackdrop}`,
    dioramaArt: config.dioramaArt && Object.fromEntries(
      Object.entries(config.dioramaArt).map(([scheme, layers]) => [scheme,
        Object.fromEntries(Object.entries(layers).map(([layer, file]) => [layer, `${directory}/${file}`])),
      ]),
    ),
    terrain: `${directory}/${config.terrain ?? "terrain.webp"}`,
    surfaceDetail: config.surfaceDetail && `${directory}/${config.surfaceDetail}`,
    rockDetail: config.rockDetail && `${directory}/${config.rockDetail}`,
    terrainOverview: config.terrainOverview && `${directory}/${config.terrainOverview}`,
    panoramaOverlay: config.panoramaOverlay && {
      ...config.panoramaOverlay,
      file: `${directory}/${config.panoramaOverlay.file}`,
    },
    postcardFrame: config.postcardFrame && `${directory}/${config.postcardFrame}`,
    sprites: {
      clip: variants("clip"),
      note: variants("note"),
      task: `${spriteDirectory}/task.webp`,
      beacon: `${spriteDirectory}/beacon.webp`,
    },
    highlights: { 1: highlights[0], 2: highlights[1], 3: highlights[2] },
    tasks: { ...(tasks ?? { origin: { x: -490, y: 295 }, columns: 3 }), spacing: config.diorama ? 350 : 128 },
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
