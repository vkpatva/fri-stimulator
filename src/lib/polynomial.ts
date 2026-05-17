import { Field } from "./field";

/**
 * Univariate polynomial over F_p, stored in ascending coefficient order.
 * P(x) = c₀ + c₁x + c₂x² + …
 */
export class Polynomial {
  constructor(
    public coefficients: bigint[],
    public field: Field
  ) {
    this.trim();
  }

  private trim(): void {
    while (
      this.coefficients.length > 1 &&
      this.coefficients[this.coefficients.length - 1] === 0n
    ) {
      this.coefficients.pop();
    }
  }

  static constant(c: bigint, field: Field): Polynomial {
    return new Polynomial([field.mod(c)], field);
  }

  degree(): number {
    return this.coefficients.length - 1;
  }

  evaluate(x: bigint): bigint {
    let acc = 0n;
    for (let i = this.coefficients.length - 1; i >= 0; i--) {
      acc = this.field.add(this.field.mul(acc, x), this.coefficients[i]!);
    }
    return acc;
  }

  evaluateOverDomain(domain: bigint[]): bigint[] {
    return domain.map((x) => this.evaluate(x));
  }

  /**
   * P(x) = P_even(x²) + x·P_odd(x²)
   * Used in FRI folding (see FRI blog: even/odd decomposition).
   */
  splitEvenOdd(): { even: Polynomial; odd: Polynomial } {
    const evenCoeffs: bigint[] = [];
    const oddCoeffs: bigint[] = [];
    for (let i = 0; i < this.coefficients.length; i++) {
      if (i % 2 === 0) evenCoeffs.push(this.coefficients[i]!);
      else oddCoeffs.push(this.coefficients[i]!);
    }
    return {
      even: new Polynomial(evenCoeffs, this.field),
      odd: new Polynomial(oddCoeffs, this.field),
    };
  }

  /** Coefficient fold: P'(y) = P_even(y) + α·P_odd(y). */
  fold(alpha: bigint): Polynomial {
    const { even, odd } = this.splitEvenOdd();
    const maxLen = Math.max(even.coefficients.length, odd.coefficients.length);
    const out: bigint[] = [];
    for (let i = 0; i < maxLen; i++) {
      const e = even.coefficients[i] ?? 0n;
      const o = odd.coefficients[i] ?? 0n;
      out.push(this.field.add(e, this.field.mul(alpha, o)));
    }
    return new Polynomial(out, this.field);
  }

  add(other: Polynomial): Polynomial {
    const len = Math.max(this.coefficients.length, other.coefficients.length);
    const out: bigint[] = [];
    for (let i = 0; i < len; i++) {
      out.push(
        this.field.add(this.coefficients[i] ?? 0n, other.coefficients[i] ?? 0n)
      );
    }
    return new Polynomial(out, this.field);
  }

  mulScalar(s: bigint): Polynomial {
    return new Polynomial(
      this.coefficients.map((c) => this.field.mul(c, s)),
      this.field
    );
  }

  /**
   * (P(x) − P(r)) / (x − r) when P(r) = 0 (quotient for vanishing proofs).
   */
  divideByLinear(r: bigint): Polynomial {
    const pr = this.evaluate(r);
    if (pr !== 0n) {
      throw new Error(`Polynomial does not vanish at r=${r}, got P(r)=${pr}`);
    }
    const n = this.coefficients.length;
    const out = new Array<bigint>(n - 1).fill(0n);
    let carry = 0n;
    for (let i = n - 1; i > 0; i--) {
      carry = this.coefficients[i]!;
      out[i - 1] = carry;
      carry = this.field.add(carry, this.field.mul(carry, r));
    }
    return new Polynomial(out, this.field);
  }
}

/** Lagrange interpolation at points xs (distinct) with values ys. */
export function lagrangeInterpolate(
  field: Field,
  xs: bigint[],
  ys: bigint[]
): Polynomial {
  if (xs.length !== ys.length) throw new Error("xs and ys length mismatch");
  const n = xs.length;
  let result = Polynomial.constant(0n, field);
  for (let i = 0; i < n; i++) {
    let basis = Polynomial.constant(1n, field);
    const yi = ys[i]!;
    const xi = xs[i]!;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const xj = xs[j]!;
      const num = new Polynomial([field.neg(xj), 1n], field);
      const den = field.sub(xi, xj);
      basis = multiplyPolynomials(basis, num, field);
      basis = basis.mulScalar(field.inv(den));
    }
    result = result.add(basis.mulScalar(yi));
  }
  return result;
}

function multiplyPolynomials(
  a: Polynomial,
  b: Polynomial,
  field: Field
): Polynomial {
  const out = new Array<bigint>(a.coefficients.length + b.coefficients.length - 1).fill(
    0n
  );
  for (let i = 0; i < a.coefficients.length; i++) {
    for (let j = 0; j < b.coefficients.length; j++) {
      out[i + j] = field.add(
        out[i + j]!,
        field.mul(a.coefficients[i]!, b.coefficients[j]!)
      );
    }
  }
  return new Polynomial(out, field);
}

/**
 * Fold evaluations on domain using FRI round formula:
 * f'(s²) = (f(s)+f(−s))/2 + α·(f(s)−f(−s))/(2s)
 */
export function foldEvaluations(
  field: Field,
  evaluations: bigint[],
  domain: bigint[],
  alpha: bigint
): { folded: bigint[]; newDomain: bigint[] } {
  const pairs = domain.length / 2;
  const folded: bigint[] = [];
  const newDomain: bigint[] = [];
  for (let i = 0; i < pairs; i++) {
    const s = domain[i]!;
    const negIdx = domain.indexOf(field.neg(s));
    const fs = evaluations[i]!;
    const fns = evaluations[negIdx]!;
    const even = field.half(field.add(fs, fns));
    const odd = field.mul(field.sub(fs, fns), field.inv(field.mul(2n, s)));
    const fp = field.add(even, field.mul(alpha, odd));
    folded.push(fp);
    newDomain.push(field.mul(s, s));
  }
  return { folded, newDomain };
}
