/// <reference types="node" />
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Vitest blanks CSS imports, even with ?raw, so the files are read from disk.
const srcDir = `${import.meta.dirname}/../`;
const read = (path: string) => readFileSync(srcDir + path, "utf8");
const tokensCss = read("styles/tokens.css");
const spec = read("../../docs/spec.md");

type Palette = Record<string, string>;

const [lightBlock, darkBlock] = tokensCss.split(':root[data-theme="dark"]');

function colorsIn(block: string): Palette {
  const pairs = [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/gi)];
  return Object.fromEntries(pairs.map(([, name, value]) => [name, value.toLowerCase()]));
}

const light = colorsIn(lightBlock);
const darkOverrides = colorsIn(darkBlock);
const dark: Palette = { ...light, ...darkOverrides };

/** The COL-01 table: token name to its light and dark value ("same" means the light one). */
function specTable() {
  const rows = [...spec.matchAll(/^\| `([\w-]+)` \| `(#[0-9A-F]{6})`[^|]*\| ([^|]+)\|/gm)];
  return rows.map(([, name, lightValue, darkCell]) => {
    const darkValue = /`(#[0-9A-F]{6})`/.exec(darkCell)?.[1] ?? lightValue;
    return { name, light: lightValue.toLowerCase(), dark: darkValue.toLowerCase() };
  });
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

const TEXT_TOKENS = [
  "ink",
  "ink-muted",
  "primary-text",
  "secondary-text",
  "info-text",
  "info-strong",
  "alert-text",
];
const BACKGROUNDS = ["page", "panel", "soft", "hover", "late-tint"];
const OWN_TINT: Record<string, string> = {
  "primary-text": "primary-tint",
  "secondary-text": "secondary-tint",
  "info-text": "info-tint",
  "info-strong": "info-tint",
  "alert-text": "alert-tint",
};

// Light-mode pairs that were under 4.5:1 before dark mode. Light mode must not change in this
// change, so they are listed here, visibly, until the spec decides on a darker info-text.
const KNOWN_LIGHT_SHORTFALLS = [
  "info-text on page",
  "info-text on hover",
  "info-text on late-tint",
  "info-text on info-tint",
];

function textPairs() {
  return TEXT_TOKENS.flatMap((text) =>
    [...BACKGROUNDS, ...(OWN_TINT[text] ? [OWN_TINT[text]] : [])].map((bg) => [text, bg]),
  );
}

const modes = [
  ["light", light],
  ["dark", dark],
] as const;

describe("color tokens (COL-01)", () => {
  const table = specTable();

  it("reads the whole COL-01 table from the spec", () => {
    expect(table.map((row) => row.name)).toEqual(
      expect.arrayContaining(["page", "panel", "ink", "on-strong", "on-bright", "on-deep"]),
    );
    expect(table.length).toBeGreaterThanOrEqual(29);
  });

  it("has every light value from the spec", () => {
    for (const row of table) expect([row.name, light[row.name]]).toEqual([row.name, row.light]);
  });

  it("has every dark value from the spec", () => {
    for (const row of table) expect([row.name, dark[row.name]]).toEqual([row.name, row.dark]);
  });

  it("lists every color token in the spec", () => {
    expect(Object.keys(light).sort()).toEqual(table.map((row) => row.name).sort());
  });

  it("uses black shadows and scrim in dark mode (COL-06)", () => {
    for (const token of ["shadow", "shadow-lifted", "shadow-dialog", "scrim"]) {
      expect(darkBlock).toMatch(new RegExp(`--${token}:[^;]*rgba\\(0, 0, 0,`));
    }
    expect(darkBlock).toContain("color-scheme: dark");
    expect(darkBlock).not.toContain("--focus");
  });
});

describe("text contrast (NFR-04)", () => {
  for (const [mode, palette] of modes) {
    it(`meets 4.5:1 for every text and background pair in ${mode} mode`, () => {
      const failing = textPairs()
        .filter(([text, bg]) => contrast(palette[text], palette[bg]) < 4.5)
        .map(([text, bg]) => `${text} on ${bg}`);
      expect(failing).toEqual(mode === "light" ? KNOWN_LIGHT_SHORTFALLS : []);
    });

    it(`keeps text on fills readable in ${mode} mode (COL-05, SURF-04)`, () => {
      expect(contrast(palette["on-strong"], palette.ink)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(palette["on-strong"], palette["alert-text"])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(palette["on-tooltip"], palette.tooltip)).toBeGreaterThanOrEqual(4.5);
      for (const fill of ["primary", "secondary", "tertiary", "lost"]) {
        expect(contrast(palette["on-bright"], palette[fill])).toBeGreaterThanOrEqual(4.5);
      }
      // White on Cerulean and Raspberry is for large text only (decision 3)
      for (const fill of ["info", "alert"]) {
        expect(contrast(palette["on-deep"], palette[fill])).toBeGreaterThanOrEqual(3);
      }
    });
  }

  it("keeps brand fills and the text on them the same in both modes (COL-05)", () => {
    for (const token of ["primary", "secondary", "tertiary", "info", "alert", "lost"]) {
      expect(dark[token]).toBe(light[token]);
    }
    expect(dark["on-bright"]).toBe("#073b4c");
    expect(dark["on-deep"]).toBe("#ffffff");
  });
});

describe("colors live only in tokens.css (COL-01)", () => {
  const sources = readdirSync(srcDir, { recursive: true, encoding: "utf8" })
    .filter((path) => /\.(css|ts|tsx)$/.test(path))
    .filter((path) => !/\.test\.tsx?$/.test(path) && !path.startsWith("test/"))
    .map((path) => [path, read(path)] as const);

  it("finds the app's source files", () => {
    expect(sources.length).toBeGreaterThan(50);
  });

  it("has no hex, rgb() or rgba() color in any other file", () => {
    const offenders = sources
      .filter(([path]) => path !== "styles/tokens.css")
      .filter(([, text]) => /#[0-9a-f]{3,8}\b|rgba?\(/i.test(text))
      .map(([path]) => path);
    expect(offenders).toEqual([]);
  });
});
