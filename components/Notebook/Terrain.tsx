import { useRef, useState, useSyncExternalStore } from "react"
import type { Atlas } from "./atlases"

export type Point = { x: number; y: number }
export type Camera = Point & { zoom: number }

export const mapWidth = 7040
export const mapHeight = 4312
export const postcardHeight = mapWidth * 3 / 4
export const dioramaSize = { width: 12000, height: 8000 }
export const labelZoom = .19

// Exclude the outer 4% fade on each edge when constraining the camera.
export const opaqueTerrain = { width: mapWidth * .92, height: mapHeight * .92 }

// Keep saved coordinates readable even if they predate the placement margin.
const savedBounds = { left: -mapWidth / 2 + 72, right: mapWidth / 2 - 72, top: -mapHeight / 2 + 78, bottom: mapHeight / 2 - 42 }
const placementBounds = {
  left: -mapWidth * .46,
  right: mapWidth * .46,
  top: -mapHeight * .46,
  bottom: mapHeight * .46,
}

export function canPlace(point: Point, diorama = false) {
  const clamped = constrainPlacement(point, diorama)
  return clamped.x === point.x && clamped.y === point.y
}

function clampPoint(point: Point, bounds: typeof savedBounds): Point {
  return {
    x: Math.max(bounds.left, Math.min(bounds.right, point.x)),
    y: Math.max(bounds.top, Math.min(bounds.bottom, point.y)),
  }
}

export function constrainPoint(point: Point): Point {
  return clampPoint(point, savedBounds)
}

export function constrainPlacement(point: Point, diorama = false): Point {
  if (diorama) {
    // The board's rear edge is narrower in the rendered perspective.
    const top = -1810
    const bottom = 1940
    const y = Math.max(top, Math.min(bottom, point.y))
    const halfWidth = 4700 + (y - top) / (bottom - top) * 1140
    return { x: Math.max(-halfWidth, Math.min(halfWidth, point.x)), y }
  }
  return clampPoint(point, placementBounds)
}

function motionAllowed() {
  return !matchMedia("(prefers-reduced-motion: reduce)").matches
}

function subscribeMotion(listener: () => void) {
  const preference = matchMedia("(prefers-reduced-motion: reduce)")
  preference.addEventListener("change", listener)
  return () => preference.removeEventListener("change", listener)
}

export function useMotionAllowed() {
  return useSyncExternalStore(subscribeMotion, motionAllowed)
}

function LayeredTerrain({ overview, detail, frame, showDetail }: { overview: string; detail: string; frame?: string; showDetail: boolean }) {
  const [detailLoaded, setDetailLoaded] = useState(false)
  const height = frame ? postcardHeight : mapHeight

  return <div className="atlas-landscape" aria-hidden="true"
    style={{ width: mapWidth, height, left: -mapWidth / 2, top: -height / 2 }}>
    <img className="atlas-terrain atlas-terrain-transparent" src={overview} alt="" draggable={false}
      hidden={showDetail && detailLoaded} />
    {(showDetail || detailLoaded) && <img className="atlas-terrain atlas-terrain-transparent" src={detail}
      alt="" draggable={false} hidden={!showDetail || !detailLoaded} onLoad={() => setDetailLoaded(true)} />}
    {frame && <img className="atlas-terrain atlas-terrain-transparent atlas-postcard-frame" src={frame} alt="" draggable={false} />}
  </div>
}

export function Terrain({ atlas, board, hasWorkbench, showDetail }: {
  atlas: Atlas; board: string; hasWorkbench: boolean; showDetail: boolean
}) {
  if (atlas.diorama) {
    // Keep the static board at artwork scale. The 12000 × 8000 map is a
    // coordinate system, and doesn't need an equally large animated layer.
    const width = 1536
    const scale = dioramaSize.width / width
    const height = dioramaSize.height / scale
    const className = hasWorkbench ? "atlas-terrain atlas-terrain-transparent" : "atlas-terrain"
    return <div className="atlas-landscape atlas-diorama" aria-hidden="true"
      style={{ width, height, left: -width / 2, top: -height / 2, transform: `scale(${scale})` }}>
      <img className={className} src={board} alt="" draggable={false} />
    </div>
  }
  if (atlas.panoramaOverlay) {
    return <PanoramaTerrain terrain={atlas.terrain} overlay={atlas.panoramaOverlay} />
  }
  if (atlas.terrainOverview) {
    return <LayeredTerrain key={atlas.id} overview={atlas.terrainOverview} detail={atlas.terrain} frame={atlas.postcardFrame} showDetail={showDetail} />
  }
  return <LegacyTerrain atlas={atlas} />
}

function PanoramaTerrain({ terrain, overlay }: { terrain: string; overlay: NonNullable<Atlas["panoramaOverlay"]> }) {
  const animate = useMotionAllowed()
  const surround = useRef<HTMLCanvasElement>(null)

  return <div className="atlas-landscape" aria-hidden="true"
    style={{ width: mapWidth, height: mapHeight, left: -mapWidth / 2, top: -mapHeight / 2 }}>
    <canvas ref={surround} className="atlas-surround" width={384} height={128} />
    <div className="atlas-terrain atlas-panorama">
      <img src={terrain} alt="" draggable={false} onLoad={({ currentTarget: image }) => {
        const backdrop = surround.current
        backdrop?.getContext("2d")?.drawImage(image, 0, 0, backdrop.width, backdrop.height)
      }} />
      {animate && <img className="atlas-panorama-overlay" src={overlay.file} alt="" draggable={false}
        style={{ left: `${overlay.x * 100}%`, top: `${overlay.y * 100}%`,
          width: `${overlay.width * 100}%`, height: `${overlay.height * 100}%` }} />}
    </div>
  </div>
}

function LegacyTerrain({ atlas }: { atlas: Atlas }) {
  const animate = useMotionAllowed()
  const still = useRef<HTMLCanvasElement>(null)
  const surround = useRef<HTMLCanvasElement>(null)

  return <div className="atlas-landscape" aria-hidden="true"
    style={{ width: mapWidth, height: mapHeight, left: -mapWidth / 2, top: -mapHeight / 2 }}>
    <canvas key={`surround-${atlas.terrain}`} ref={surround} className="atlas-surround" width={320} height={196} />
    {!animate && <canvas key={`still-${atlas.terrain}`} ref={still} className="atlas-terrain" />}
    <img key={`${atlas.terrain}-${animate}`} className={animate ? "atlas-terrain" : undefined}
      src={atlas.terrain} alt="" draggable={false} hidden={!animate} onLoad={({ currentTarget: image }) => {
        const backdrop = surround.current
        backdrop?.getContext("2d")?.drawImage(image, 0, 0, backdrop.width, backdrop.height)
        const canvas = still.current
        if (!canvas) return
        canvas.width = image.naturalWidth
        canvas.height = image.naturalHeight
        // Drawing an animated image to canvas uses its default image or first frame.
        canvas.getContext("2d")?.drawImage(image, 0, 0)
      }} />
  </div>
}
