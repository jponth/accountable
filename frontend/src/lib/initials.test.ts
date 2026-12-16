import { describe, expect, it } from "vitest";
import { initials } from "./initials";

describe("initials (APP-08)", () => {
  it.each([
    ["Jo Smith", "JS"],
    ["Cher", "C"],
    ["Mary Ann van Dyke", "MD"],
    ["sam@example.com", "S"],
    ["  jo   smith  ", "JS"],
    ["", ""],
  ])("%j is %j", (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});
