/**
 * Arithmetic in the prime field F_p.
 * All operations reduce modulo p; division uses the modular inverse.
 */
export class Field {
  constructor(public readonly p: bigint) {
    if (p <= 1n) throw new Error(`Field modulus must be prime and > 1, got ${p}`);
  }

  /** Reduce a (possibly negative) integer into [0, p). */
  mod(a: bigint): bigint {
    const r = a % this.p;
    return r < 0n ? r + this.p : r;
  }

  add(a: bigint, b: bigint): bigint {
    return this.mod(a + b);
  }

  sub(a: bigint, b: bigint): bigint {
    return this.mod(a - b);
  }

  mul(a: bigint, b: bigint): bigint {
    return this.mod(a * b);
  }

  neg(a: bigint): bigint {
    return a === 0n ? 0n : this.p - this.mod(a);
  }

  /**
   * Modular inverse via extended Euclidean algorithm.
   * Throws if a ≡ 0 (mod p).
   */
  inv(a: bigint): bigint {
    const x = this.mod(a);
    if (x === 0n) throw new Error("Cannot invert zero in finite field");
    let [old_r, r] = [x, this.p];
    let [old_s, s] = [1n, 0n];
    while (r !== 0n) {
      const q = old_r / r;
      [old_r, r] = [r, old_r - q * r];
      [old_s, s] = [s, old_s - q * s];
    }
    if (old_r !== 1n) throw new Error(`Element ${a} has no inverse mod ${this.p}`);
    return this.mod(old_s);
  }

  div(a: bigint, b: bigint): bigint {
    return this.mul(a, this.inv(b));
  }

  /** Binary exponentiation: a^e mod p. */
  pow(a: bigint, e: bigint): bigint {
    let base = this.mod(a);
    let exp = e < 0n ? -e : e;
    let result = 1n;
    while (exp > 0n) {
      if (exp & 1n) result = this.mul(result, base);
      base = this.mul(base, base);
      exp >>= 1n;
    }
    if (e < 0n) return this.inv(result);
    return result;
  }

  /** Half of a in F_p (requires 2 | p−1 for even splits; toy primes satisfy this). */
  half(a: bigint): bigint {
    return this.div(a, 2n);
  }
}

export const FIELD_PRESETS: { label: string; p: bigint }[] = [
  { label: "F₁₇ (toy)", p: 17n },
  { label: "F₉₇", p: 97n },
  { label: "F₂₅₇", p: 257n },
  { label: "F_{2³¹−1}", p: 2147483647n },
];

export function fieldFromPreset(label: string): Field {
  const preset = FIELD_PRESETS.find((f) => f.label === label);
  if (!preset) throw new Error(`Unknown field preset: ${label}`);
  return new Field(preset.p);
}
