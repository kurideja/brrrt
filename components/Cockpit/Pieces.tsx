import { useState, type CSSProperties, type ReactNode } from "react"
import type { BeaconSize, NodeHighlight, NodeSprite, Note } from "@/db/notebook"
import type { Atlas } from "./atlases"
import { beaconSize, beaconSizes } from "./beacons"
import type { Item } from "./items"

export const spriteChoices = ["standard", "alternate", "compact"] as const
const highlightChoices = [1, 2, 3] as const
const buildings: Record<NodeSprite, NonNullable<Note["building"]>> = {
  standard: "cottage",
  alternate: "tower",
  compact: "hangar",
}

export type NodeAppearanceChange =
  | { kind: "sprite"; value: NodeSprite }
  | { kind: "beacon-size"; value: BeaconSize }
  | { kind: "highlight"; value?: NodeHighlight }

export function noteBuilding(style: NodeSprite) {
  return buildings[style]
}

export function spriteStyle(item: Item): NodeSprite {
  if (item.type === "notes") {
    return spriteChoices.find((style) => buildings[style] === item.value.building) ?? "standard"
  }
  return item.value.sprite && spriteChoices.includes(item.value.sprite) ? item.value.sprite : "standard"
}

export function Piece({ item, atlas }: { item: Item; atlas: Atlas }) {
  const role = item.type === "clips" ? "clip" : item.value.beacon ? "beacon" : item.value.task ? "task" : "note"
  const image = role === "clip" || role === "note" ? atlas.sprites[role][spriteStyle(item)].image : atlas.sprites[role]

  const scale = item.type === "notes" && item.value.beacon ? beaconSizes[beaconSize(item.value)].scale : undefined
  return <span className={`piece atlas-sprite sprite-${role}`} aria-hidden="true"
    style={scale === undefined ? undefined : { "--beacon-scale": scale } as CSSProperties}>
    <img src={image} alt="" draggable={false} />
  </span>
}

type StyleOption = { id: string; title: string; art: ReactNode; save: () => Promise<boolean> }

function StyleOptions({ label, options, selected, disabled }: {
  label: string
  options: StyleOption[]
  selected: string
  disabled: boolean
}) {
  const [pending, setPending] = useState<StyleOption>()
  return <div className="node-styles" role="radiogroup" aria-label={label}>
    {options.map((option) => <label key={option.id} title={option.title}>
      <input type="radio" name={label} aria-label={option.title} disabled={disabled}
        checked={(pending?.id ?? selected) === option.id}
        onChange={() => {
          setPending(option)
          void option.save().finally(() => setPending((current) => current === option ? undefined : current))
        }} />
      <span className="node-style-preview">{option.art}</span>
    </label>)}
  </div>
}

export function NodeStylePicker({ item, atlas, disabled, onChange }: {
  item: Item
  atlas: Atlas
  disabled: boolean
  onChange: (item: Item, change: NodeAppearanceChange) => Promise<boolean>
}) {
  const variants = item.type === "clips" ? atlas.sprites.clip : item.value.task || item.value.beacon ? undefined : atlas.sprites.note
  const beacon = item.type === "notes" && item.value.beacon ? item.value : undefined
  const highlights: StyleOption[] = [
    { id: "default", title: "Theme default", art: <span className="node-color-swatch is-default" />, save: () => onChange(item, { kind: "highlight" }) },
    ...highlightChoices.map((id) => ({
      id: String(id), title: `Variant ${id}`,
      art: <span className="node-color-swatch" style={{ color: atlas.highlights[id] }} />,
      save: () => onChange(item, { kind: "highlight", value: id }),
    })),
  ]

  return <>
    {beacon && <StyleOptions label="Beacon size" disabled={disabled} selected={beaconSize(beacon)}
      options={(["small", "medium", "large"] as const).map((id) => ({
        id, title: beaconSizes[id].title,
        art: <img className="node-sprite-preview" src={atlas.sprites.beacon} alt="" draggable={false}
          style={{ transform: `scale(${beaconSizes[id].scale / beaconSizes.large.scale})` }} />,
        save: () => onChange(item, { kind: "beacon-size", value: id }),
      }))} />}
    {variants && <StyleOptions label="Node sprite" disabled={disabled} selected={spriteStyle(item)}
      options={spriteChoices.map((id) => ({
        id, title: variants[id].title,
        art: <img className="node-sprite-preview" src={variants[id].image} alt="" draggable={false} />,
        save: () => onChange(item, { kind: "sprite", value: id }),
      }))} />}
    <StyleOptions label="Highlight color" options={highlights} selected={String(item.value.highlight ?? "default")} disabled={disabled} />
  </>
}
