import { z } from "zod";

// Ids and names

/** A plain index would also find "constructor" and friends, which are valid ids. */
export function own<T>(record: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

export const idSchema = z.string().regex(/^[a-z0-9-]+$/).max(60);
export const nameSchema = z.string().trim().min(1).max(60);
const keySchema = z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/);

/** Windows can't reliably create files with these names, whatever the extension. */
const reservedOnWindows = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/;

/** Whether a style or component can be stored under this id. */
export function isFileId(id: string): boolean {
  return idSchema.safeParse(id).success && !reservedOnWindows.test(id);
}

/** A permanent id from a first name. `fallback` is for names with no Latin letters or digits. */
export function toId(name: string, taken: Iterable<string>, fallback: "style" | "component"): string {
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

/** Active when nothing else is. */
export const DEFAULT_STYLE = "warm-neutral";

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
  "plus-jakarta-sans": { name: "Plus Jakarta Sans", css: "var(--pg-face-plus-jakarta-sans, system-ui), sans-serif" },
  zodiak: { name: "Zodiak", css: "var(--pg-face-zodiak, serif), serif" },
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

export const styleSchema = z.strictObject({
  name: nameSchema,
  colors: z.record(tokenSchema, colorSchema),
  /** Labels in the editor, for renamed colours only. Code always uses the token. */
  colorNames: z.partialRecord(tokenSchema, nameSchema).optional(),
  type: typeSchema,
});
export type Style = z.infer<typeof styleSchema>;
export type Styles = Record<string, Style>;

/** Any part of a style: one edit in the styles panel. */
export type StyleValues = {
  colors?: Partial<Record<ColorToken, Partial<z.infer<typeof colorSchema>>>>;
  type?: Partial<Style["type"]>;
};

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
  group: groupSchema,
  /** The first variant and the first state are the defaults. */
  variants: z.array(z.string().min(1)).min(1),
  settings: z.record(keySchema, settingSchema),
  states: z.array(z.string().min(1)).min(1),
  pairs: z.array(z.tuple([tokenSchema, tokenSchema])),
  /** Only for a component that keeps its own colours and fonts in every style: each text colour and what is behind it. */
  ownColors: z.array(z.tuple([hexSchema, hexSchema])).min(1).optional(),
});
export type ComponentSettings = z.infer<typeof componentSettingsSchema>;
export type Components = Record<string, ComponentSettings>;
export type BrokenComponent = { path: string; detail: string };

/**
 * Sorts out what the settings.ts files export, by folder name. The type check would find a mistake too, but
 * the dev server doesn't run it, and one component without `states` would take the whole editor down.
 */
export function checkComponents(found: Record<string, unknown>): { components: Components; broken: BrokenComponent[] } {
  const components: Components = {};
  const broken: BrokenComponent[] = [];
  for (const [id, settings] of Object.entries(found)) {
    const result = componentSettingsSchema.safeParse(settings);
    if (!isFileId(id)) {
      broken.push({ path: `components/${id}`, detail: "The folder name needs only lowercase letters, digits and hyphens." });
    } else if (!result.success) {
      broken.push({ path: `components/${id}/settings.ts`, detail: z.prettifyError(result.error) });
    } else components[id] = result.data;
  }
  return { components, broken };
}

// Component names (components/*/component.json)

/** Apart from settings.ts, so the editor can rename a component without writing code. */
export const componentInfoSchema = z.strictObject({
  name: nameSchema,
  /** The id of the component this one is a variation of. */
  variationOf: idSchema.optional(),
});
export type ComponentInfo = z.infer<typeof componentInfoSchema>;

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

// Drafts

// Not strict: files saved when components had style overrides still load, without them.
const setupSchema = z.object({
  variant: z.string(),
  /** Only values that differ from the defaults. */
  settings: z.record(keySchema, z.union([z.string(), z.number(), z.boolean()])),
});
export type Setup = z.infer<typeof setupSchema>;

// Workspace (workspace.json)

export const zoomLimits = { min: 0.25, max: 2 } as const;

// Not strict: the "look" that previews had before variations is dropped.
const previewSchema = z.object({
  component: idSchema,
  state: z.string(),
  /** By component id. */
  drafts: z.record(idSchema, setupSchema),
});
export type Preview = z.infer<typeof previewSchema>;

// Not strict: a field that no longer exists, such as the old "width", is dropped instead of rejecting the saved file.
export const workspaceSchema = z.object({
  view: z.enum(["focus", "compare", "grid"]),
  grid: z.union([z.strictObject({ group: groupSchema }), z.strictObject({ component: idSchema })]),
  activeStyle: idSchema,
  /** "system" follows the computer. The store turns it into a Mode. */
  mode: z.enum([...modeSchema.options, "system"]),
  zoom: z.number().min(zoomLimits.min).max(zoomLimits.max),
  selected: z.int().min(0),
  previews: z.array(previewSchema),
});
export type Workspace = z.infer<typeof workspaceSchema>;

// Messages between editor and preview

export type ToEditor = { type: "ready" } | { type: "select" } | { type: "size"; size: PreviewSize };
/** In whole pixels, with the space around the component. */
export type PreviewSize = {
  /** What the component takes when nothing limits its width. */
  width: number;
  height: number;
  /** The height at the width it has now. */
  currentHeight: number;
};
export type ToPreview = { type: "state"; state: PreviewState };
export type PreviewState = {
  component: string;
  variant: string;
  state: string;
  /** Defaults filled in. */
  settings: Record<string, SettingValue>;
  mode: Mode;
  /** CSS variables for <html>. */
  vars: Record<string, string>;
};

// Save routes

/** SHA-256 of the file the edit started from. `null` means the file must not exist yet. */
const baseSchema = z.string().regex(/^[0-9a-f]{64}$/).nullable();
export const saveBodySchema = <T extends z.ZodType>(data: T) => z.strictObject({ base: baseSchema, data });
export const deleteBodySchema = z.strictObject({ base: baseSchema });
export const copyBodySchema = z.strictObject({ name: nameSchema });

export type SaveAnswer =
  | { fingerprint: string | null }
  | { error: "invalid"; message: string }
  /** The server tried, but for example the file is read-only. */
  | { error: "failed"; message: string }
  | { error: "forbidden" }
  | { error: "unknown" }
  | { error: "changed"; fingerprint: string | null; data: unknown }
  /** `by` holds the ids of the components that use it. */
  | { error: "in-use"; by?: string[] };

/** A new variation: its id, and what its component.json holds. */
export type CopyAnswer =
  | { id: string; info: ComponentInfo; fingerprint: string }
  | Extract<SaveAnswer, { error: "invalid" | "failed" | "forbidden" | "unknown" }>;
