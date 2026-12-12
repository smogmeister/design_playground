/** Readable text for a name from settings.ts: "mainAction" is "Main action", "side-by-side" is "Side by side". */
export function label(name: string): string {
  const words = name
    .replace(/([a-z0-9])([A-Z])/g, (_, before, capital) => `${before} ${capital.toLowerCase()}`)
    .replace(/(?<=[a-z])-(?=[a-z0-9])/gi, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
