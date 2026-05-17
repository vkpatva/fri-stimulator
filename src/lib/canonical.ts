import { Field } from "./field";
import { Polynomial } from "./polynomial";

/** Canonical F₁₇ example from the spec — used to verify the simulator. */
export const CANONICAL = {
  equation: "x*x + x = 12",
  witness: 3n,
  fieldLabel: "F₁₇ (toy)",
  domainSize: 8n,
  blowup: 4,
  omega: 2n,
  domain: [1n, 2n, 4n, 8n, 16n, 15n, 13n, 9n] as bigint[],
  alpha: 3n,
  queryS: 2n,
  A: { coeffs: [11n, 9n], evals: [3n, 12n, 13n, 15n, 2n, 10n, 9n, 7n] },
  B: { coeffs: [5n, 15n], evals: [3n, 1n, 14n, 6n, 7n, 9n, 13n, 4n] },
  C: { coeffs: [6n, 3n], evals: [9n, 12n, 1n, 13n, 3n, 0n, 11n, 16n] },
  H: { coeffs: [16n], evals: [16n, 16n, 16n, 16n, 16n, 16n, 16n, 16n] },
  Z: { coeffs: [2n, 15n, 1n] }, // (x-1)(x-2) = x² - 3x + 2 → [2,-3,1] mod 17 = [2,14,1]
  foldedA: 4n,
};

export function canonicalPolynomials(field: Field): Record<string, Polynomial> {
  return {
    A: new Polynomial(CANONICAL.A.coeffs, field),
    B: new Polynomial(CANONICAL.B.coeffs, field),
    C: new Polynomial(CANONICAL.C.coeffs, field),
    H: new Polynomial(CANONICAL.H.coeffs, field),
    Z: new Polynomial([2n, 14n, 1n], field),
  };
}
