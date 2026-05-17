import { describe, it, expect } from "vitest";
import { Field } from "./field";
import { buildDomain, domainPairs } from "./domain";
import { CANONICAL } from "./canonical";

describe("domain", () => {
  const f = new Field(17n);

  it("builds canonical D0", () => {
    const d = buildDomain(f, 2n, 8n);
    expect(d).toEqual(CANONICAL.domain);
  });

  it("(s, -s) pairs", () => {
    const pairs = domainPairs(f, CANONICAL.domain);
    expect(pairs.length).toBe(4);
    for (const { s, negS, i, j } of pairs) {
      expect(f.add(s, negS)).toBe(0n);
      expect(CANONICAL.domain[j]).toBe(negS);
      expect(CANONICAL.domain[i]).toBe(s);
    }
  });
});
