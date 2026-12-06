import type { BeaconSize, Note } from "@/db/notebook"

export const beaconSizes = {
  small: { title: "Small beacon", radius: 560, scale: .85 },
  medium: { title: "Medium beacon", radius: 1100, scale: 1.15 },
  large: { title: "Large beacon", radius: 1800, scale: 1.45 },
} satisfies Record<BeaconSize, { title: string; radius: number; scale: number }>

export function beaconSize(note: Note): BeaconSize {
  if (note.beaconSize === "medium" || note.beaconSize === "large") return note.beaconSize
  return "small"
}
