import { colorTokens, fonts, type Mode, type Style, type StyleValues } from "./schema";

/** `over` wins, value by value. A colour can change in one mode only. */
export function mergeValues<T extends StyleValues>(base: T, over: StyleValues): T {
  const colors = { ...base.colors };
  for (const token of colorTokens) {
    if (over.colors?.[token]) colors[token] = { ...colors[token], ...over.colors[token] };
  }
  return { ...base, colors, type: { ...base.type, ...over.type } };
}

/** The CSS variables for <html>. None without a style. */
export function styleVars(style: Style | undefined, mode: Mode): Record<string, string> {
  if (!style) return {};
  const { colors, type } = style;
  return {
    ...Object.fromEntries(colorTokens.map((token) => [`--pg-${token}`, colors[token][mode]])),
    "--pg-font-heading": fonts[type.headingFont].css,
    "--pg-font-body": fonts[type.bodyFont].css,
    "--pg-base": `${type.baseSize}rem`,
    "--pg-scale": String(type.scale),
    "--pg-heading-weight": String(type.headingWeight),
  };
}
