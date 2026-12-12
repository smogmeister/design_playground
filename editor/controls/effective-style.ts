import { own, type Overrides, type Style, type Styles } from "../../lib/schema";
import { mergeValues } from "../../lib/style-vars";

/** The values a part really gets: the active style, then every override from the component down to the part. "" is the component. */
export function effectiveStyle(active: Style, overrides: Overrides, styles: Styles, part: string): Style {
  const names = part === "" ? [] : part.split("/");
  const paths = ["", ...names.map((_, index) => names.slice(0, index + 1).join("/"))];
  return paths.reduce((style, path) => {
    const override = own(overrides, path);
    const other = override?.style === undefined ? undefined : own(styles, override.style);
    return mergeValues(mergeValues(style, other ?? {}), override?.values ?? {});
  }, active);
}
