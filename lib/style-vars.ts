import { colorTokens, fonts, own, type Mode, type Override, type Overrides, type Style, type Styles, type StyleValues } from "./schema";

/** `over` wins, value by value. A colour can change in one mode only. */
export function mergeValues<T extends StyleValues>(base: T, over: StyleValues): T {
  const colors = { ...base.colors };
  for (const token of colorTokens) {
    if (over.colors?.[token]) colors[token] = { ...colors[token], ...over.colors[token] };
  }
  return { ...base, colors, type: { ...base.type, ...over.type } };
}

/** The CSS variables for the given values. Anything not given is left out, so the surrounding value shows through. */
function toVars({ colors, type }: StyleValues, mode: Mode): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const token of colorTokens) {
    const color = colors?.[token]?.[mode];
    if (color) vars[`--pg-${token}`] = color;
  }
  if (type?.headingFont) vars["--pg-font-heading"] = fonts[type.headingFont].css;
  if (type?.bodyFont) vars["--pg-font-body"] = fonts[type.bodyFont].css;
  if (type?.baseSize !== undefined) vars["--pg-base"] = `${type.baseSize}rem`;
  if (type?.scale !== undefined) vars["--pg-scale"] = String(type.scale);
  if (type?.headingWeight !== undefined) vars["--pg-heading-weight"] = String(type.headingWeight);
  return vars;
}

/** The override's own style, if it still exists, with its single values on top. */
function overrideValues(override: Override, styles: Styles): StyleValues {
  const style = override.style === undefined ? undefined : own(styles, override.style);
  return mergeValues<StyleValues>(style ?? {}, override.values ?? {});
}

/** Variables for <html> (key "") and for each overridden part. A part gets only what it overrides. */
export function styleVars(
  style: Style | undefined,
  overrides: Overrides,
  styles: Styles,
  mode: Mode,
): Record<string, Record<string, string>> {
  const { "": root = {}, ...parts } = overrides;
  const vars = { "": toVars(mergeValues<StyleValues>(style ?? {}, overrideValues(root, styles)), mode) };
  return Object.assign(
    vars,
    Object.fromEntries(Object.entries(parts).map(([part, override]) => [part, toVars(overrideValues(override, styles), mode)])),
  );
}
