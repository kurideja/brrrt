import { resolveTheme, savedTheme } from "@/lib/theme"

const theme = savedTheme()
document.documentElement.dataset.theme = theme
document.documentElement.dataset.colorScheme = resolveTheme(theme, matchMedia("(prefers-color-scheme: dark)").matches).scheme
