import { describe, expect, it } from "vitest";
import {
  matches,
  numeric,
  expression,
  ruleFor,
  board,
  title,
  explanation,
} from "../src/math";
describe("mathematical rule contracts", () => {
  it("recognizes positive multiples and factors without reversing the relation", () => {
    expect(matches(numeric(12), { mode: "multiples", target: 3 })).toBe(true);
    expect(matches(numeric(7), { mode: "multiples", target: 3 })).toBe(false);
    expect(matches(numeric(3), { mode: "factors", target: 12 })).toBe(true);
    expect(matches(numeric(24), { mode: "factors", target: 12 })).toBe(false);
  });
  it("excludes one, zero, negatives and squares from primes", () => {
    for (const value of [-1, 0, 1, 4, 9, 49])
      expect(matches(numeric(value), ruleFor("primes", 1))).toBe(false);
    for (const value of [2, 3, 17, 47])
      expect(matches(numeric(value), ruleFor("primes", 1))).toBe(true);
  });
  it("uses arithmetic equality and not-equality rather than less-than", () => {
    for (const seed of [
      expression(3, "×", 2),
      expression(12, "÷", 2),
      expression(9, "−", 3),
      expression(2, "+", 4),
    ]) {
      expect(matches(seed, { mode: "equality", target: 6 })).toBe(true);
      expect(matches(seed, { mode: "inequality", target: 6 })).toBe(false);
    }
    expect(
      matches(expression(7, "+", 2), { mode: "inequality", target: 6 }),
    ).toBe(true);
  });
});

it("generates exactly ten matches in all six patches and broadens prime range", () => {
  for (const mode of [
    "multiples",
    "factors",
    "primes",
    "equality",
    "inequality",
  ] as const) {
    for (let level = 1; level <= 6; level++) {
      const rule = ruleFor(mode, level),
        cells = board(rule, 57);
      expect(cells).toHaveLength(30);
      expect(cells.filter((s) => matches(s, rule))).toHaveLength(10);
      expect(cells.every((s) => Number.isFinite(s.value))).toBe(true);
    }
  }
  expect(
    Math.max(...board(ruleFor("primes", 6), 57).map((s) => s.value)),
  ).toBeGreaterThan(30);
});

it("explains each rule using the attempted seed and right calculation", () => {
  const examples = [
    [
      numeric(5),
      { mode: "multiples", target: 3 },
      "Harvest multiples of 3",
      "5 is not a positive multiple of 3.",
    ],
    [
      numeric(5),
      { mode: "factors", target: 12 },
      "Harvest factors of 12",
      "5 does not divide 12 evenly.",
    ],
    [
      numeric(1),
      { mode: "primes", target: 2 },
      "Harvest prime numbers",
      "1 is not prime.",
    ],
    [
      expression(2, "+", 3),
      { mode: "equality", target: 6 },
      "Harvest expressions equal to 6",
      "2 + 3 = 5, not 6.",
    ],
    [
      expression(2, "×", 3),
      { mode: "inequality", target: 6 },
      "Harvest expressions not equal to 6",
      "2 × 3 = 6.",
    ],
  ] as const;
  for (const [seed, rule, instruction, feedback] of examples) {
    expect(title(rule)).toBe(instruction);
    expect(explanation(seed, rule)).toContain(feedback);
    expect(matches(seed, rule)).toBe(false);
  }
  expect(ruleFor("factors", 8).target).toBe(48);
});
