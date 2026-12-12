import { z } from "zod";

// Ids and names

/** A plain index would also find "constructor" and friends, which are valid ids. */
export function own<T>(record: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

export const idSchema = z.string().regex(/^[a-z0-9-]+$/).max(60);
export const nameSchema = z.string().trim().min(1).max(60);
const keySchema = z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/);
/** "" is the component itself. Deeper parts join with a slash: "card/action". */
const partPathSchema = z.string().regex(/^([a-zA-Z][a-zA-Z0-9]*(\/[a-zA-Z][a-zA-Z0-9]*)*)?$/);

/** Windows can't reliably create files with these names, whatever the extension. */
const reservedOnWindows = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/;

/** A permanent id from a first name. `fallback` is for names with no Latin letters or digits. */
export function toId(name: string, taken: Iterable<string>, fallback: "style" | "look"): string {
  const base =
    name
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 40)
      .replace(/^-|-$/g, "") || fallback;
  const used = new Set(taken);
  let id = base;
  for (let n = 2; used.has(id) || reservedOnWindows.test(id); n++) id = `${base}-${n}`;
  return id;
}

// Styles

export const colorTokens = [
  "background",
  "surface",
  "foreground",
  "muted",
  "primary",
  "on-primary",
  "accent",
  "on-accent",
  "border",
  "error",
  "on-error",
] as const;
export type ColorToken = (typeof colorTokens)[number];

/**
 * The fonts a style can use. next/font makes up its own family names, so app/(preview)/fonts.ts
 * has to load each font with the variable named in `css`, set on <html>. The fallback sits inside
 * var(), because a missing variable would otherwise make the whole value invalid.
 */
export const fonts = {
  "hanken-grotesk": { name: "Hanken Grotesk", css: "var(--pg-face-hanken-grotesk, system-ui), sans-serif" },
  "source-serif-4": { name: "Source Serif 4", css: "var(--pg-face-source-serif-4, serif), serif" },
  system: { name: "System", css: "system-ui, sans-serif" },
} as const;
export type FontId = keyof typeof fonts;
export const fontIds = Object.keys(fonts) as [FontId, ...FontId[]];

export const typeLimits = {
  baseSize: { min: 0.75, max: 1.5 },
  scale: { min: 1, max: 1.7 },
  headingWeight: { min: 100, max: 900, step: 100 },
} as const;

const modeSchema = z.enum(["light", "dark"]);
export type Mode = z.infer<typeof modeSchema>;

const tokenSchema = z.enum(colorTokens);
const hexSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const colorSchema = z.strictObject({ light: hexSchema, dark: hexSchema });
const typeSchema = z.strictObject({
  headingFont: z.enum(fontIds),
  bodyFont: z.enum(fontIds),
  /** In rem. */
  baseSize: z.number().min(typeLimits.baseSize.min).max(typeLimits.baseSize.max),
  scale: z.number().min(typeLimits.scale.min).max(typeLimits.scale.max),
  headingWeight: z
    .number()
    .min(typeLimits.headingWeight.min)
    .max(typeLimits.headingWeight.max)
    .multipleOf(typeLimits.headingWeight.step),
});
export type TypeField = keyof z.infer<typeof typeSchema>;

export const styleSchema = z.strictObject({
  name: nameSchema,
  colors: z.record(tokenSchema, colorSchema),
  type: typeSchema,
});
export type Style = z.infer<typeof styleSchema>;
export type Styles = Record<string, Style>;

/** Any part of a style: what an override changes, or one edit in the styles modal. */
export const styleValuesSchema = z.strictObject({
  colors: z.partialRecord(tokenSchema, colorSchema.partial()).optional(),
  type: typeSchema.partial().optional(),
});
export type StyleValues = z.infer<typeof styleValuesSchema>;

export const overrideSchema = z.strictObject({
  style: idSchema.optional(),
  values: styleValuesSchema.optional(),
});
export type Override = z.infer<typeof overrideSchema>;

const overridesSchema = z.record(partPathSchema, overrideSchema);
export type Overrides = z.infer<typeof overridesSchema>;

// Component settings (components/*/settings.ts)

const groupSchema = z.enum(["atom", "molecule", "organism"]);
export type Group = z.infer<typeof groupSchema>;

const sectionSchema = z.enum(["layout", "appearance", "content"]);
const settingSchema = z.discriminatedUnion("type", [
  z
    .strictObject({
      section: sectionSchema,
      type: z.literal("select"),
      options: z.array(z.string().min(1)).min(1),
      default: z.string(),
    })
    .refine((s) => s.options.includes(s.default), "The default must be one of the options"),
  z.strictObject({ section: sectionSchema, type: z.literal("toggle"), default: z.boolean() }),
  z
    .strictObject({
      section: sectionSchema,
      type: z.literal("number"),
      min: z.number(),
      max: z.number(),
      step: z.number().positive().optional(),
      default: z.number(),
    })
    .refine((s) => s.min <= s.default && s.default <= s.max, "The default must be between min and max"),
  z.strictObject({ section: sectionSchema, type: z.literal("text"), default: z.string() }),
]);
export type Setting = z.infer<typeof settingSchema>;

export const componentSettingsSchema = z.strictObject({
  name: nameSchema,
  group: groupSchema,
  /** The first variant and the first state are the defaults. */
  variants: z.array(z.string().min(1)).min(1),
  settings: z.record(keySchema, settingSchema),
  states: z.array(z.string().min(1)).min(1),
  parts: z.record(keySchema, idSchema),
  pairs: z.array(z.tuple([tokenSchema, tokenSchema])),
});
export type ComponentSettings = z.infer<typeof componentSettingsSchema>;
export type Components = Record<string, ComponentSettings>;

export type SettingValue = string | number | boolean;

export function isValidSetting(setting: Setting, value: SettingValue): boolean {
  switch (setting.type) {
    case "select":
      return setting.options.includes(value as string);
    case "toggle":
      return typeof value === "boolean";
    case "number":
      return typeof value === "number" && value >= setting.min && value <= setting.max;
    case "text":
      return typeof value === "string";
  }
}

/** Every part that can be overridden, nested ones included, with the component it holds. */
export function partPaths(components: Components, component: string): Record<string, string> {
  const paths: Record<string, string> = {};
  const visit = (id: string, prefix: string, parents: string[]) => {
    if (parents.includes(id)) return;
    for (const [part, child] of Object.entries(own(components, id)?.parts ?? {})) {
      paths[prefix + part] = child;
      visit(child, `${prefix}${part}/`, [...parents, id]);
    }
  };
  visit(component, "", []);
  return paths;
}

// Looks (components/*/looks.json) and drafts

const setupSchema = z.strictObject({
  variant: z.string(),
  /** Only values that differ from the defaults. */
  settings: z.record(keySchema, z.union([z.string(), z.number(), z.boolean()])),
  overrides: overridesSchema,
});
export type Setup = z.infer<typeof setupSchema>;

export const looksSchema = z.record(idSchema, setupSchema.extend({ name: nameSchema }));
/** One component's looks, by look id. */
export type Looks = z.infer<typeof looksSchema>;

// Workspace (workspace.json)

export const zoomLimits = { min: 0.25, max: 2 } as const;

const previewSchema = z.strictObject({
  component: idSchema,
  look: idSchema.nullable(),
  state: z.string(),
  /** Keys are "component" or "component/look". */
  drafts: z.record(z.string().regex(/^[a-z0-9-]+(\/[a-z0-9-]+)?$/), setupSchema),
});
export type Preview = z.infer<typeof previewSchema>;

export const workspaceSchema = z.strictObject({
  view: z.enum(["focus", "compare", "grid"]),
  grid: z.union([z.strictObject({ group: groupSchema }), z.strictObject({ component: idSchema })]),
  activeStyle: idSchema,
  /** "system" follows the computer. The store turns it into a Mode. */
  mode: z.enum([...modeSchema.options, "system"]),
  width: z.enum(["phone", "tablet", "full"]),
  zoom: z.number().min(zoomLimits.min).max(zoomLimits.max),
  selected: z.int().min(0),
  previews: z.array(previewSchema),
});
export type Workspace = z.infer<typeof workspaceSchema>;

export function draftKey(component: string, look: string | null): string {
  return look === null ? component : `${component}/${look}`;
}

// Where a style is used. The delete route and the store both refuse while this is not empty.

export type StyleUse =
  | { where: "toolbar" }
  | { where: "look"; component: string; look: string }
  | { where: "draft"; component: string; look: string | null; preview: number };

export function styleUses(style: string, workspace: Workspace, looks: Record<string, Looks>): StyleUse[] {
  const uses: StyleUse[] = [];
  const isUsedIn = (setup: Setup) => Object.values(setup.overrides).some((override) => override.style === style);

  if (workspace.activeStyle === style) uses.push({ where: "toolbar" });
  for (const [component, componentLooks] of Object.entries(looks)) {
    for (const [look, setup] of Object.entries(componentLooks)) {
      if (isUsedIn(setup)) uses.push({ where: "look", component, look });
    }
  }
  workspace.previews.forEach((preview, index) => {
    for (const [key, setup] of Object.entries(preview.drafts)) {
      const [component, look = null] = key.split("/");
      if (isUsedIn(setup)) uses.push({ where: "draft", component, look, preview: index });
    }
  });
  return uses;
}

// Messages between editor and preview

export type ToEditor = { type: "ready" } | { type: "select" };
export type ToPreview = { type: "state"; state: PreviewState };
export type PreviewState = {
  component: string;
  variant: string;
  state: string;
  /** Defaults filled in. */
  settings: Record<string, SettingValue>;
  mode: Mode;
  /** "" is <html>, other keys are part names. */
  vars: Record<string, Record<string, string>>;
};

// Save routes

/** SHA-256 of the file the edit started from. `null` means the file must not exist yet. */
const baseSchema = z.string().regex(/^[0-9a-f]{64}$/).nullable();
export const saveBodySchema = <T extends z.ZodType>(data: T) => z.strictObject({ base: baseSchema, data });
export const deleteBodySchema = z.strictObject({ base: baseSchema });

export type SaveAnswer =
  | { fingerprint: string | null }
  | { error: "invalid"; message: string }
  | { error: "forbidden" }
  | { error: "unknown" }
  | { error: "changed"; fingerprint: string | null; data: unknown }
  | { error: "in-use"; usedBy: StyleUse[] };
