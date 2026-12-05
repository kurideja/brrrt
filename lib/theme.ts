export type ColorScheme = "light" | "dark"

export const uiThemes: readonly { id: string; title: string; scheme: ColorScheme }[] = [
  { id: "light", title: "Light", scheme: "light" },
  { id: "dark", title: "Dark", scheme: "dark" },
]

export const themeKey = "brrrt-theme"

export function savedTheme() {
  try {
    const value = localStorage.getItem(themeKey)
    if (value && uiThemes.some(({ id }) => id === value)) return value
  } catch { /* The theme can still be changed for this tab. */ }
  return "auto"
}

export function resolveTheme(id: string, systemDark: boolean) {
  const scheme = systemDark ? "dark" : "light"
  return uiThemes.find((theme) => theme.id === id) ?? { id: scheme, scheme }
}
