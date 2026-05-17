import { Field } from "./field";
import { lagrangeInterpolate, Polynomial } from "./polynomial";

export type R1CS = {
  A: bigint[][];
  B: bigint[][];
  C: bigint[][];
  witness: bigint[];
};

/**
 * Parse a simple equation like "x*x + x = 12" with witness variable x.
 * Builds R1CS for z = [1, x, x²] with two constraints.
 */
export function parseEquation(
  equation: string,
  witnessValue: bigint,
  field: Field
): R1CS {
  const cleaned = equation.replace(/\s+/g, "").toLowerCase();
  const eqMatch = cleaned.match(/^(.+)=(.+)$/);
  if (!eqMatch) throw new Error("Equation must contain '='");

  const left = eqMatch[1]!;
  const right = eqMatch[2]!;

  const x = field.mod(witnessValue);
  const x2 = field.mul(x, x);

  // Only support x^2 + x = c pattern for v1
  const leftNorm = left.replace(/x\^2|x²/g, "x*x");
  const rightVal = parseConst(right, field);

  if (leftNorm !== "x*x+x" && leftNorm !== "x+x*x") {
    throw new Error(
      `v1 supports x² + x = c only; got left side "${left}"`
    );
  }

  if (field.add(x2, x) !== rightVal) {
    throw new Error(
      `Witness x=${x} does not satisfy equation in F_${field.p}: x²+x=${field.add(x2, x)} ≠ ${rightVal}`
    );
  }

  // z = [1, x, x²]
  const z = [1n, x, x2];
  const A = [
    [0n, 1n, 0n],
    [1n, 1n, 0n],
  ];
  const B = [
    [0n, 1n, 0n],
    [1n, 0n, 0n],
  ];
  const C = [
    [0n, 0n, 1n],
    [field.mod(rightVal), 0n, 0n],
  ];

  return { A, B, C, witness: z };
}

function parseConst(s: string, field: Field): bigint {
  const n = BigInt(s);
  return field.mod(n);
}

export function parseR1CSMatrices(
  aStr: string,
  bStr: string,
  cStr: string,
  witnessStr: string,
  field: Field
): R1CS {
  const A = parseMatrix(aStr, field);
  const B = parseMatrix(bStr, field);
  const C = parseMatrix(cStr, field);
  const witness = witnessStr
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((x) => field.mod(BigInt(x)));

  validateR1CS(A, B, C, witness, field);
  return { A, B, C, witness };
}

function parseMatrix(s: string, field: Field): bigint[][] {
  const rows = s
    .trim()
    .split(";")
    .map((r) => r.trim())
    .filter(Boolean);
  return rows.map((row) =>
    row.split(/[\s,]+/).map((x) => field.mod(BigInt(x)))
  );
}

export function validateR1CS(
  A: bigint[][],
  B: bigint[][],
  C: bigint[][],
  z: bigint[],
  field: Field
): void {
  const rows = A.length;
  if (B.length !== rows || C.length !== rows) {
    throw new Error("A, B, C must have the same number of rows");
  }
  for (let i = 0; i < rows; i++) {
    const az = dot(A[i]!, z, field);
    const bz = dot(B[i]!, z, field);
    const cz = dot(C[i]!, z, field);
    if (field.mul(az, bz) !== cz) {
      throw new Error(
        `R1CS row ${i + 1} failed: (A·z)(B·z)=${field.mul(az, bz)} ≠ C·z=${cz}`
      );
    }
  }
}

function dot(row: bigint[], z: bigint[], field: Field): bigint {
  let s = 0n;
  for (let i = 0; i < row.length; i++) {
    s = field.add(s, field.mul(row[i] ?? 0n, z[i] ?? 0n));
  }
  return s;
}

/**
 * R1CS → QAP via Lagrange interpolation on row labels {1,…,m}.
 * Returns witness-column polynomials A, B, C, vanishing Z, and quotient H.
 */
export function r1csToQAP(
  A: bigint[][],
  B: bigint[][],
  C: bigint[][],
  z: bigint[],
  field: Field
): {
  Apoly: Polynomial;
  Bpoly: Polynomial;
  Cpoly: Polynomial;
  Hpoly: Polynomial;
  Zpoly: Polynomial;
} {
  const m = A.length;
  const labels = Array.from({ length: m }, (_, i) => BigInt(i + 1));

  const aVals = A.map((row) => dot(row, z, field));
  const bVals = B.map((row) => dot(row, z, field));
  const cVals = C.map((row) => dot(row, z, field));

  const Apoly = lagrangeInterpolate(field, labels, aVals);
  const Bpoly = lagrangeInterpolate(field, labels, bVals);
  const Cpoly = lagrangeInterpolate(field, labels, cVals);

  // Z(x) = ∏ (x − labelᵢ)
  let Zpoly = Polynomial.constant(1n, field);
  for (const r of labels) {
    const linear = new Polynomial([field.neg(r), 1n], field);
    Zpoly = multiplyPolys(Zpoly, linear, field);
  }

  // H(x) = (A·B − C) / Z on witness domain (polynomial division when exact)
  const ab = multiplyPolys(Apoly, Bpoly, field);
  const abMinusC = ab.add(Cpoly.mulScalar(field.neg(1n)));
  const Hpoly = divideExact(abMinusC, Zpoly, field);

  return { Apoly, Bpoly, Cpoly, Hpoly, Zpoly };
}

function multiplyPolys(a: Polynomial, b: Polynomial, field: Field): Polynomial {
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

function divideExact(
  num: Polynomial,
  den: Polynomial,
  field: Field
): Polynomial {
  let remainder = new Polynomial(num.coefficients.slice(), field);
  const denDeg = den.degree();
  const lcDen = den.coefficients[denDeg]!;
  const quotCoeffs: bigint[] = [];

  while (remainder.degree() >= denDeg) {
    const deg = remainder.degree();
    const lcNum = remainder.coefficients[deg]!;
    const qCoeff = field.div(lcNum, lcDen);
    const shift = deg - denDeg;
    while (quotCoeffs.length <= shift) quotCoeffs.push(0n);
    quotCoeffs[shift] = qCoeff;

    const term = new Polynomial(
      Array.from({ length: shift }, () => 0n).concat([
        field.mul(qCoeff, den.coefficients[0] ?? 0n),
        ...den.coefficients.map((c) => field.mul(qCoeff, c)),
      ]),
      field
    );
    // subtract qCoeff * x^shift * den
    const sub = scaleShiftPoly(den, qCoeff, shift, field);
    remainder = polySub(remainder, sub, field);
  }

  if (remainder.degree() >= 0 && remainder.coefficients.some((c) => c !== 0n)) {
    throw new Error("Division not exact: remainder non-zero");
  }

  return new Polynomial(quotCoeffs.length ? quotCoeffs : [0n], field);
}

function scaleShiftPoly(
  p: Polynomial,
  scalar: bigint,
  shift: number,
  field: Field
): Polynomial {
  const coeffs = Array.from({ length: shift }, () => 0n).concat(
    p.coefficients.map((c) => field.mul(c, scalar))
  );
  return new Polynomial(coeffs, field);
}

function polySub(a: Polynomial, b: Polynomial, field: Field): Polynomial {
  const len = Math.max(a.coefficients.length, b.coefficients.length);
  const out: bigint[] = [];
  for (let i = 0; i < len; i++) {
    out.push(
      field.sub(a.coefficients[i] ?? 0n, b.coefficients[i] ?? 0n)
    );
  }
  return new Polynomial(out, field);
}

export function formatPoly(p: Polynomial): string {
  const terms: string[] = [];
  for (let i = p.coefficients.length - 1; i >= 0; i--) {
    const c = p.coefficients[i]!;
    if (c === 0n) continue;
    const abs = c > p.field.p / 2n ? c - p.field.p : c;
    const sign =
      terms.length === 0
        ? abs < 0n
          ? "−"
          : ""
        : abs < 0n
          ? " − "
          : " + ";
    const mag = abs < 0n ? -abs : abs;
    const coeff =
      i === 0
        ? `${mag}`
        : mag === 1n
          ? i === 1
            ? "x"
            : `x^${i}`
          : i === 1
            ? `${mag}x`
            : `${mag}x^${i}`;
    terms.push(`${sign}${coeff}`);
  }
  return terms.join("") || "0";
}
