// Finds colours and fonts in a component's source, without running it.
import palette from "tailwindcss/colors";
import ts from "typescript";
import { colorTokens } from "../lib/schema";

/** A piece of text that can hold class names or a CSS value, and the attribute or property it is the value of. */
type Piece = { text: string; line: number; property?: string };
type Found = { line: number; problem: string };

const tokens = colorTokens.join("|");
const paletteNames = Object.keys(palette).filter((name) => !/^(inherit|current|transparent|black|white)$/.test(name));
const colourUtility =
  "(?:bg|text|border(?:-(?:[xytrblse]|bs|be))?|divide|outline|ring|ring-offset|inset-ring|shadow|inset-shadow|drop-shadow|text-shadow|decoration|accent|caret|fill|stroke|from|via|to|placeholder)";

const paletteClass = new RegExp(`^${colourUtility}-(?:(?:${paletteNames.join("|")})-\\d{2,3}|black|white)(?:/|$)`);
const arbitraryClass = new RegExp(`^${colourUtility}-[[(](.+)[\\])](?:/.+)?$`);
const fontClass = /^font-(?:sans$|serif$|mono$|[[(](?!\d|weight:|number:))/;
const tokenClass = new RegExp(`^(text|placeholder|bg)-(${tokens})(/.+)?$`);

const colourProperty = /color|background|border|outline|shadow|filter|fill|stroke/i;
const colourFunction = /(?<![a-z0-9-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark|device-cmyk)\(/i;
const hex = /(?<![a-z0-9&/-]|url\()#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/i;
/** "Invoice #1234" is text, not a colour. */
const numberInText = /[a-z.,!?] #\d+/gi;
const tokenVariable = new RegExp(`--(?:(?:color|font|pg-font)-[a-z]|pg-(?:${tokens})(?![\\w-]))`);
const namedColours = new Set(
  `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood
  cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray
  darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen
  darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue
  firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew
  hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan
  lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray
  lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue
  mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred
  midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid
  palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple
  rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue
  slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white
  whitesmoke yellow yellowgreen`.split(/\s+/),
);

/** Colours and fonts that would ignore a style change. */
export function hardCoded(file: string, source: string): Found[] {
  return readPieces(file, source).flatMap(({ text, line, property }) => {
    const problem = valueProblem(text, property) ?? text.split(/\s+/).map(classProblem).find(Boolean);
    return problem ? { line, problem } : [];
  });
}

/** The text and background tokens used in class names, such as `muted` in "md:text-muted/75". */
export function usedColours(file: string, source: string) {
  return readPieces(file, source).flatMap(({ text, line }) =>
    text.split(/\s+/).flatMap((word) => {
      const { variants, name } = splitClass(word);
      const [, kind, token, opacity] = name.match(tokenClass) ?? [];
      return token ? { line, token, word, isText: kind !== "bg", isFill: kind === "bg" && !variants && !opacity } : [];
    }),
  );
}

function valueProblem(text: string, property = ""): string | undefined {
  const isColour = colourProperty.test(property);
  const colour =
    (isColour ? text : text.replace(numberInText, "")).match(hex)?.[0] ??
    (colourFunction.test(text) || (isColour && hasNamedColour(text)) ? text.trim() : undefined);
  if (colour) return `hard-codes the colour "${colour}". Use a colour token's class, such as text-muted or bg-surface`;
  const variable = text.match(tokenVariable);
  if (variable) return `uses a style's variable directly in "${text.trim()}". Use the token's class, such as text-muted or font-body`;
  // `font` also holds sizes: "16px Arial".
  const isFont = /^font-?family$/i.test(property) || (property === "font" && /\d/.test(text));
  if (isFont && text.trim() && !/^\s*(inherit|initial|unset)\s*$/.test(text)) {
    return `hard-codes the font "${text.trim()}". Use font-heading or font-body`;
  }
}

function classProblem(word: string): string | undefined {
  const { name } = splitClass(word);
  const [, property, value] = name.match(/^\[([\w-]+):(.+)\]$/) ?? [];
  if (property) return valueProblem(value.replaceAll("_", " "), property);
  if (fontClass.test(name)) return `hard-codes a font with "${word}". Use font-heading or font-body`;
  const arbitrary = name.match(arbitraryClass)?.[1];
  // A bare variable is a colour to Tailwind, unless a hint such as "length:" says otherwise.
  if (paletteClass.test(name) || (arbitrary && (/^(color:|var\(|--)/.test(arbitrary) || hasNamedColour(arbitrary)))) {
    return `hard-codes a colour with "${word}". Use a colour token's class, such as text-muted or bg-surface`;
  }
}

function hasNamedColour(value: string) {
  return value.toLowerCase().split(/[\s,()_/]+/).some((word) => namedColours.has(word));
}

/** "md:hover:bg-primary/90!" is the variants "md:hover:" and the name "bg-primary/90". */
function splitClass(word: string) {
  let depth = 0;
  let start = 0;
  for (let i = 0; i < word.length; i++) {
    if ("[(".includes(word[i])) depth++;
    else if ("])".includes(word[i])) depth--;
    else if (word[i] === ":" && depth === 0) start = i + 1;
  }
  return { variants: word.slice(0, start), name: word.slice(start).replace(/^!|!$/g, "") };
}

function readPieces(file: string, source: string): Piece[] {
  return file.endsWith(".css") ? readCss(source) : readCode(file, source);
}

function readCss(source: string): Piece[] {
  const css = source.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));
  const line = (index: number) => css.slice(0, index).split("\n").length;
  return [
    ...css.matchAll(/([\w-]+)\s*:\s*([^;{}]+)(?=[;}])/g).map((m) => ({ property: m[1], text: m[2], line: line(m.index) })),
    ...css.matchAll(/@apply\s+([^;}]+)/g).map((m) => ({ text: m[1], line: line(m.index) })),
  ];
}

/** Every string in the code. Comments, text on the page and links are left out: "#add" can be a link. */
function readCode(file: string, source: string): Piece[] {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const pieces: Piece[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) {
      const property = propertyOf(node);
      const line = tree.getLineAndCharacterOfPosition(node.getStart()).line + 1;
      if (!property || !/href$/i.test(property)) pieces.push({ text: node.text, line, property });
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return pieces;
}

/** The property or plain HTML attribute that can get this text as its value, also through `a ? "x" : "y"`. */
function propertyOf(node: ts.Node): string | undefined {
  const { parent } = node;
  if (ts.isPropertyAssignment(parent)) return parent.initializer === node ? nameOf(parent.name) : undefined;
  if (ts.isJsxAttribute(parent)) {
    const isHtml = /^[a-z]/.test(parent.parent.parent.tagName.getText());
    return isHtml ? nameOf(parent.name) : undefined;
  }
  const passesOn =
    (ts.isConditionalExpression(parent) && parent.condition !== node) ||
    (ts.isBinaryExpression(parent) && /^(\+|\|\||&&|\?\?)$/.test(parent.operatorToken.getText())) ||
    ts.isJsxExpression(parent) ||
    ts.isParenthesizedExpression(parent) ||
    ts.isAsExpression(parent) ||
    ts.isTemplateExpression(parent) ||
    ts.isTemplateSpan(parent);
  return passesOn ? propertyOf(parent) : undefined;
}

function nameOf(name: ts.PropertyName | ts.JsxAttributeName) {
  return ts.isStringLiteralLike(name) ? name.text : name.getText();
}
