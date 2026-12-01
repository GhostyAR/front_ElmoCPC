import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import postcss, { type Declaration, type Rule } from "postcss";
import { describe, expect, it } from "vitest";

const stylesheet = postcss.parse(
  readFileSync(resolve(process.cwd(), "src/styles/competition.css"), "utf8"),
);

function mobileRule(selector: string, maxWidth: number): Rule | undefined {
  let match: Rule | undefined;

  stylesheet.walkAtRules("media", (media) => {
    if (!media.params.includes(`max-width: ${maxWidth}px`)) return;
    media.walkRules(selector, (rule) => {
      match = rule;
    });
  });

  return match;
}

function declaration(rule: Rule | undefined, property: string) {
  return rule?.nodes
    .filter((node): node is Declaration => node.type === "decl")
    .find((node) => node.prop === property)?.value;
}

describe("mobile route layouts", () => {
  it("keeps narrow landing grids and dashboard dialogs within a phone width", () => {
    expect(declaration(mobileRule(".landing-page :is(.stats-grid, .prizes-grid)", 420), "grid-template-columns")).toBe(
      "minmax(0, 1fr)",
    );
    expect(declaration(mobileRule(".admin-page .modal", 420), "max-height")).toBe(
      "calc(100dvh - 2rem)",
    );
  });
});
