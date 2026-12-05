import { useRef, useSyncExternalStore } from "react"
import type { Atlas } from "./atlases"

export type Point = { x: number; y: number }
export type Camera = Point & { zoom: number }

export const mapWidth = 3520
export const mapHeight = 2156

// The fully opaque center of edge-mask.png, as a fraction of the terrain bounds.
export const opaqueTerrain = { width: mapWidth * .65, height: mapHeight * .69 }

// Keep saved coordinates readable even if they predate the placement margin.
const savedBounds = { left: -mapWidth / 2 + 72, right: mapWidth / 2 - 72, top: -mapHeight / 2 + 78, bottom: mapHeight / 2 - 42 }
const placementBounds = {
  left: -mapWidth * .38,
  right: mapWidth * .38,
  top: -mapHeight * .39,
  bottom: mapHeight * .39,
}

export function canPlace(point: Point) {
  return point.x >= placementBounds.left && point.x <= placementBounds.right
    && point.y >= placementBounds.top && point.y <= placementBounds.bottom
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

export function constrainPlacement(point: Point): Point {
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

export function Terrain({ atlas }: { atlas: Atlas }) {
  const animate = useSyncExternalStore(subscribeMotion, motionAllowed)
  const still = useRef<HTMLCanvasElement>(null)

  return <div className="atlas-landscape" aria-hidden="true"
    style={{ width: mapWidth, height: mapHeight, left: -mapWidth / 2, top: -mapHeight / 2 }}>
    {animate ? <img className="atlas-terrain" src={atlas.terrain} alt="" draggable={false} /> : <>
      <canvas key={`still-${atlas.terrain}`} ref={still} className="atlas-terrain" />
      <img key={atlas.terrain} src={atlas.terrain} alt="" hidden onLoad={({ currentTarget: image }) => {
        const canvas = still.current
        if (!canvas) return
        canvas.width = image.naturalWidth
        canvas.height = image.naturalHeight
        // Drawing an animated image to canvas uses its default image or first frame.
        canvas.getContext("2d")?.drawImage(image, 0, 0)
      }} />
    </>}
  </div>
}
