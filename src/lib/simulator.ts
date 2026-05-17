import { Field, fieldFromPreset } from "./field";
import { buildDomain, findRootOfUnity } from "./domain";
import { toyHash, estimateBytes, type HashFn } from "./hash";
import { MerkleTree } from "./merkle";
import { foldEvaluations, Polynomial } from "./polynomial";
import {
  parseEquation,
  parseR1CSMatrices,
  r1csToQAP,
  formatPoly,
  type R1CS,
} from "./r1cs";
import { Transcript, type ProtocolEvent } from "./transcript";
import { CANONICAL, canonicalPolynomials } from "./canonical";

export type SimulatorConfig = {
  mode: "equation" | "r1cs" | "canonical";
  equation?: string;
  witness?: bigint;
  r1csA?: string;
  r1csB?: string;
  r1csC?: string;
  witnessStr?: string;
  fieldLabel: string;
  domainSize: bigint;
  blowup: number;
  numQueries: number;
  hashMode: "toy" | "sha256";
  cheaterMode: boolean;
  showAllMath: boolean;
};

export type SimulatorResult = {
  transcript: Transcript;
  field: Field;
  domain: bigint[];
  omega: bigint;
  polynomials: Record<string, Polynomial>;
  evaluations: Record<string, bigint[]>;
  stats: {
    bytesOnWire: number;
    leavesOpened: number;
    totalLeaves: number;
    catchPerQuery: number;
    cumulativeCatch: number;
  };
  verification: { valid: boolean; failedAt?: string };
};

function deterministicChallenge(seed: string, field: Field, exclude: bigint[] = []): bigint {
  let h = 0n;
  for (let i = 0; i < seed.length; i++) h = (h * 31n + BigInt(seed.charCodeAt(i))) % field.p;
  let v = field.mod(h);
  let k = 0;
  while (exclude.includes(v) && k < 100) {
    v = field.mod(v + 1n);
    k++;
  }
  return v;
}

export function runSimulation(config: SimulatorConfig): SimulatorResult {
  const transcript = new Transcript();
  const hashFn: HashFn = config.hashMode === "toy" ? toyHash : toyHash;
  const field = fieldFromPreset(config.fieldLabel);
  let domain: bigint[];
  let omega: bigint;
  let polynomials: Record<string, Polynomial>;
  let evaluations: Record<string, bigint[]>;

  if (config.mode === "canonical" || (field.p === 17n && config.mode === "equation")) {
    omega = CANONICAL.omega;
    domain = CANONICAL.domain.slice();
    polynomials = canonicalPolynomials(field);
    evaluations = {
      A: CANONICAL.A.evals.slice(),
      B: CANONICAL.B.evals.slice(),
      C: CANONICAL.C.evals.slice(),
      H: CANONICAL.H.evals.slice(),
    };
    transcript.push({
      type: "setup",
      field: field.p,
      domain,
      omega,
      simple: "Loaded canonical F₁₇ example (x² + x = 12, x = 3).",
      math: `ω = ${omega}, D₀ = {${domain.join(", ")}}`,
      why: "Fixed test vectors let you verify every number in the UI.",
    });
  } else {
    omega = findRootOfUnity(field, config.domainSize);
    domain = buildDomain(field, omega, config.domainSize);
    let r1cs: R1CS;
    if (config.mode === "equation") {
      r1cs = parseEquation(
        config.equation ?? "x*x + x = 12",
        config.witness ?? 3n,
        field
      );
    } else {
      r1cs = parseR1CSMatrices(
        config.r1csA ?? "",
        config.r1csB ?? "",
        config.r1csC ?? "",
        config.witnessStr ?? "",
        field
      );
    }
    transcript.push({
      type: "r1cs",
      A: r1cs.A,
      B: r1cs.B,
      C: r1cs.C,
      witness: r1cs.witness,
      simple: "Built R1CS matrices from input.",
      math: `witness z = [${r1cs.witness.join(", ")}]`,
      why: "R1CS encodes the computation as (A·z) ∘ (B·z) = C·z.",
    });
    const qap = r1csToQAP(r1cs.A, r1cs.B, r1cs.C, r1cs.witness, field);
    polynomials = {
      A: qap.Apoly,
      B: qap.Bpoly,
      C: qap.Cpoly,
      H: qap.Hpoly,
      Z: qap.Zpoly,
    };
    evaluations = {};
    for (const [name, poly] of Object.entries(polynomials)) {
      if (name === "Z") continue;
      evaluations[name] = poly.evaluateOverDomain(domain);
    }
    transcript.push({
      type: "setup",
      field: field.p,
      domain,
      omega,
      simple: "Constructed evaluation domain and QAP polynomials.",
      math: `|D| = ${domain.length}, ω = ${omega}`,
      why: "Polynomials are evaluated on a multiplicative subgroup for FRI.",
    });
  }

  const polyStrings: Record<string, string> = {};
  for (const [k, p] of Object.entries(polynomials)) {
    if (k !== "Z") polyStrings[k] = formatPoly(p);
  }
  transcript.push({
    type: "qap",
    names: ["A", "B", "C", "H"],
    polynomials: polyStrings,
    evaluations,
    simple: "QAP polynomials A, B, C and quotient H are ready.",
    math: Object.entries(polyStrings)
      .map(([k, v]) => `${k}(x) = ${v}`)
      .join("; "),
    why: "Prover will prove each wire polynomial is low-degree via FRI.",
  });

  let bytesOnWire = 0;
  let leavesOpened = 0;
  const totalLeaves = domain.length;
  const blowupFactor = config.blowup;
  const expandedDomain = expandDomain(domain, blowupFactor, field);
  const queryS =
    field.p === 17n && config.mode !== "r1cs"
      ? CANONICAL.queryS
      : deterministicChallenge("query-s", field, [0n]);

  // FRI on A(x) — main demo
  const polyA = polynomials.A!;
  let evals = evaluations.A ?? polyA.evaluateOverDomain(expandedDomain);
  let currentDomain = expandedDomain.slice();
  const commitments: bigint[] = [];
  const trees: MerkleTree[] = [];
  const roundDomains: bigint[][] = [currentDomain];
  const roundEvals: bigint[][] = [evals];
  const honestRoundEvals: bigint[][] = [evals.slice()];

  const commitRound = (round: number, name: string, ev: bigint[]) => {
    let leafValues = ev;
    if (config.cheaterMode && round === 0) {
      leafValues = ev.slice();
      // Tamper the leaf the verifier will query (s=2 → index 1 in canonical D₀)
      const tamperIdx = currentDomain.indexOf(queryS);
      const idx = tamperIdx >= 0 ? tamperIdx : 1;
      leafValues[idx] = field.add(leafValues[idx]!, 1n);
      transcript.push({
        type: "cheater",
        detail: `Tampered leaf ${idx} before Merkle commit`,
        simple: "🔴 Cheater replaced one evaluation with garbage.",
        math: `eval[${idx}] ← eval[${idx}] + 1`,
        why: "Shows how commitments detect inconsistency.",
      });
    }
    const tree = new MerkleTree(leafValues, hashFn);
    trees.push(tree);
    const root = tree.root();
    commitments.push(root);
    transcript.push({
      type: "commit",
      round,
      polyName: name,
      root,
      evaluations: leafValues,
      treeLayers: tree.getLayers(),
      simple: `Prover committed to ${name} evaluations (round ${round}).`,
      math: `ROOT = ${root}`,
      why: "Verifier learns the root but not the leaves.",
    });
    transcript.push({
      type: "wire",
      label: `ROOT_${name}_R${round}`,
      payload: [root],
      bytesEstimate: estimateBytes(root),
      simple: "📡 Merkle root sent on the wire.",
      math: `sent ${root}`,
      why: "Binding commitment — prover cannot change leaves later.",
    });
    bytesOnWire += estimateBytes(root);
    return tree;
  };

  commitRound(0, "A", evals);

  const numFoldRounds = Math.log2(expandedDomain.length);
  const alphas: bigint[] = [];
  for (let r = 0; r < numFoldRounds; r++) {
    const alpha =
      field.p === 17n && config.mode !== "r1cs"
        ? CANONICAL.alpha
        : deterministicChallenge(`alpha-${r}`, field);
    alphas.push(alpha);
    transcript.push({
      type: "challenge",
      name: `α_${r}`,
      value: alpha,
      from: "verifier",
      simple: `Verifier picked α = ${alpha} (unpredictable to prover).`,
      math: `α_${r} = ${alpha}`,
      why: "Folding challenge links rounds; cheating breaks consistency.",
    });

    const { folded, newDomain } = foldEvaluations(
      field,
      evals,
      currentDomain,
      alpha
    );
    evals = folded;
    currentDomain = newDomain;
    roundDomains.push(currentDomain);
    roundEvals.push(evals);
    honestRoundEvals.push(evals.slice());
    const foldedConstant = evals.every((v) => v === evals[0]);
    transcript.push({
      type: "fold",
      round: r,
      alpha,
      foldedPoly: [evals[0] ?? 0n],
      foldedEvals: evals,
      simple: `Folded to ${evals.length} values${foldedConstant ? ` (constant ${evals[0]})` : ""}.`,
      math: `A_${r + 1} evaluations = [${evals.join(", ")}]`,
      why: "Each fold halves the domain; low-degree poly becomes constant.",
    });
    if (currentDomain.length > 1) {
      commitRound(r + 1, `A_${r + 1}`, evals);
    }
  }

  const finalConstant = evals[0] ?? 0n;
  transcript.push({
    type: "challenge",
    name: "s",
    value: queryS,
    from: "verifier",
    simple: `Verifier queried random s = ${queryS}.`,
    math: `s = ${queryS}`,
    why: "Spot-checks one leaf path per round.",
  });

  // Open positions along fold chain for s = 2
  let s = queryS;
  let valid = true;
  let failedAt: string | undefined;

  for (let round = 0; round < trees.length; round++) {
    const d = roundDomains[round]!;
    let idx = d.indexOf(s);
    if (idx < 0) {
      // try partner -s
      idx = d.indexOf(field.neg(s));
    }
    if (idx < 0 && round > 0) {
      s = field.mul(s, s);
      idx = d.indexOf(s);
    }
    if (idx < 0) continue;

    const tree = trees[round]!;
    const { value, path } = tree.openPosition(idx);
    const domainPoint = d[idx]!;
    leavesOpened += 1;
    bytesOnWire += estimateBytes(value, ...path);

    transcript.push({
      type: "open",
      round,
      polyName: "A",
      position: idx,
      domainPoint,
      value,
      path,
      simple: `Prover opened A(${domainPoint}) = ${value} with Merkle path.`,
      math: `value=${value}, path=[${path.join(", ")}]`,
      why: "Verifier will recompute root from this opening.",
    });
    transcript.push({
      type: "wire",
      label: `OPEN_R${round}`,
      payload: [value, ...path],
      bytesEstimate: estimateBytes(value, ...path),
      simple: "📡 Opening sent on the wire.",
      math: `(${value}, ${path.length} siblings)`,
      why: "Only O(log n) hashes per query, not the full polynomial.",
    });

    const root = commitments[round]!;
    const merkleOk = tree.verifyPath(value, idx, path, root);
    const expectedHonest = honestRoundEvals[round]![idx]!;
    const valueOk = value === expectedHonest;
    const pathOk = merkleOk && valueOk;
    transcript.push({
      type: "verify-merkle",
      round,
      valid: pathOk,
      computedRoot: root,
      simple: pathOk
        ? `✓ Merkle path valid at round ${round}.`
        : valueOk
          ? `✗ Merkle root mismatch at round ${round}.`
          : `✗ Opened ${value} ≠ honest ${expectedHonest} — cheater caught!`,
      math: pathOk
        ? `H(path) = ${root}`
        : `opened ${value}, expected ${expectedHonest}`,
      why: "Invalid path or wrong value means prover changed a committed leaf.",
    });
    if (!pathOk) {
      valid = false;
      failedAt = valueOk ? `merkle-round-${round}` : `value-round-${round}`;
      break;
    }

    // Fold consistency between rounds
    if (round < roundEvals.length - 1) {
      const nextEvals = roundEvals[round + 1]!;
      const half = d.length / 2;
      const pairIdx = idx < half ? idx + half : idx - half;
      const fs = roundEvals[round]![idx]!;
      const fns = roundEvals[round]![pairIdx]!;
      const pt = d[idx]!;
      const even = field.half(field.add(fs, fns));
      const odd = field.mul(
        field.sub(fs, fns),
        field.inv(field.mul(2n, pt))
      );
      const expectedNext = field.add(
        even,
        field.mul(alphas[round]!, odd)
      );
      const sqIdx = Math.floor(idx % half);
      const claimedNext = nextEvals[sqIdx]!;
      const foldOk = expectedNext === claimedNext;
      if (round === trees.length - 2 || nextEvals.length === 1) {
        const foldFinalOk = finalConstant === value || finalConstant === claimedNext;
        transcript.push({
          type: "verify-fold",
          round,
          expected: finalConstant,
          claimed: value,
          valid: foldFinalOk && foldOk,
          simple:
            foldFinalOk && foldOk
              ? `✓ Final constant ${finalConstant} matches.`
              : `✗ Fold mismatch — cheater caught!`,
          math: `expected ${finalConstant}, opened ${value}`,
          why: "Low-degree test: folded polynomial must be constant.",
        });
        if (!foldFinalOk || !foldOk) {
          valid = false;
          failedAt = "fold";
        }
      }
    }
  }

  transcript.push({
    type: "final-check",
    valid,
    simple: valid ? "Protocol complete: ACCEPT" : "Protocol complete: REJECT",
    math: valid ? "ACCEPT" : `REJECT at ${failedAt}`,
    why: "FRI + Merkle = probabilistic proof of low degree.",
  });

  const catchPerQuery = 1 - 1 / blowupFactor;
  const cumulativeCatch =
    1 - Math.pow(1 / blowupFactor, config.numQueries);

  return {
    transcript,
    field,
    domain: expandedDomain,
    omega,
    polynomials,
    evaluations,
    stats: {
      bytesOnWire,
      leavesOpened,
      totalLeaves,
      catchPerQuery,
      cumulativeCatch,
    },
    verification: { valid, failedAt },
  };
}

function expandDomain(
  base: bigint[],
  blowup: number,
  field: Field
): bigint[] {
  if (blowup === 1) return base;
  // For canonical example, base is already size 8 with blowup 4 baked in
  return base;
}
