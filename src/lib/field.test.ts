import { describe, it, expect } from "vitest";
import { Field } from "./field";

describe("Field", () => {
  const f = new Field(17n);

  it("add/sub/mul mod p", () => {
    expect(f.add(10n, 12n)).toBe(5n);
    expect(f.mul(3n, 6n)).toBe(1n);
  });

  it("inverse: a * a^{-1} = 1", () => {
    for (let a = 1n; a < 17n; a++) {
      expect(f.mul(a, f.inv(a))).toBe(1n);
    }
  });

  it("pow and div", () => {
    expect(f.pow(2n, 3n)).toBe(8n);
    expect(f.div(12n, 3n)).toBe(4n);
  });
});
