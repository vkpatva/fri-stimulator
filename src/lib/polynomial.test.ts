import { describe, it, expect } from "vitest";
import { Field } from "./field";
import { Polynomial, foldEvaluations } from "./polynomial";
import { CANONICAL } from "./canonical";

describe("Polynomial", () => {
  const f = new Field(17n);

  it("evaluates A(x) = 9x - 6 on domain", () => {
    const A = new Polynomial(CANONICAL.A.coeffs, f);
    const evals = A.evaluateOverDomain(CANONICAL.domain);
    expect(evals).toEqual(CANONICAL.A.evals);
  });

  it("fold A with alpha=3 gives constant 4", () => {
    const A = new Polynomial(CANONICAL.A.coeffs, f);
    const folded = A.fold(3n);
    expect(folded.evaluate(1n)).toBe(4n);
    expect(folded.degree()).toBe(0);
  });

  it("even/odd reconstruction", () => {
    const A = new Polynomial(CANONICAL.A.coeffs, f);
    const { even, odd } = A.splitEvenOdd();
    for (const x of CANONICAL.domain) {
      const x2 = f.mul(x, x);
      const recon = f.add(even.evaluate(x2), f.mul(x, odd.evaluate(x2)));
      expect(recon).toBe(A.evaluate(x));
    }
  });

  it("evaluation fold matches constant on canonical A", () => {
    let evals = CANONICAL.A.evals.slice();
    let domain = CANONICAL.domain.slice();
    while (domain.length > 1) {
      const { folded, newDomain } = foldEvaluations(f, evals, domain, 3n);
      evals = folded;
      domain = newDomain;
    }
    expect(evals[0]).toBe(4n);
  });
});
