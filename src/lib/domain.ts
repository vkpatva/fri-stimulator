import { Field } from "./field";

/**
 * Find ω ∈ F_p of multiplicative order exactly n.
 * Requires n | (p−1). Searches small powers of a generator candidate.
 */
export function findRootOfUnity(field: Field, n: bigint): bigint {
  const p = field.p;
  if (n <= 0n) throw new Error("Domain size must be positive");
  if ((p - 1n) % n !== 0n) {
    throw new Error(
      `Cannot build domain of size ${n}: (p−1)=${p - 1n} is not divisible by n`
    );
  }
  const cofactor = (p - 1n) / n;
  for (let g = 2n; g < p; g++) {
    const omega = field.pow(g, cofactor);
    if (field.pow(omega, n) !== 1n) continue;
    if (field.pow(omega, n / 2n) === 1n && n > 2n) continue;
    let ok = true;
    for (let d = 1n; d < n; d++) {
      if (n % d === 0n && field.pow(omega, d) === 1n) {
        ok = false;
        break;
      }
    }
    if (ok) return omega;
  }
  throw new Error(`No root of unity of order ${n} found in F_${p}`);
}

/** Domain D = {ω⁰, ω¹, …, ωⁿ⁻¹}. */
export function buildDomain(field: Field, omega: bigint, n: bigint): bigint[] {
  const domain: bigint[] = [];
  let w = 1n;
  for (let i = 0n; i < n; i++) {
    domain.push(w);
    w = field.mul(w, omega);
  }
  return domain;
}

/** Next-round domain: square each point (halves coset structure). */
export function squareDomain(field: Field, domain: bigint[]): bigint[] {
  const half = domain.length / 2;
  const out: bigint[] = [];
  for (let i = 0; i < half; i++) {
    out.push(field.mul(domain[i]!, domain[i]!));
  }
  return out;
}

/** Pairs (s, −s) for even-order multiplicative subgroups. */
export function domainPairs(
  field: Field,
  domain: bigint[]
): { s: bigint; negS: bigint; i: number; j: number }[] {
  const pairs: { s: bigint; negS: bigint; i: number; j: number }[] = [];
  const half = domain.length / 2;
  for (let i = 0; i < half; i++) {
    const s = domain[i]!;
    const negS = field.neg(s);
    const j = domain.indexOf(negS);
    if (j < 0) throw new Error(`Domain missing pair for ${s}`);
    pairs.push({ s, negS, i, j });
  }
  return pairs;
}
