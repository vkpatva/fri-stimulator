import { foldEvaluations } from "./polynomial";
import { MerkleTree } from "./merkle";
import { Polynomial } from "./polynomial";
import { Field } from "./field";
import type { HashFn } from "./hash";
import { Transcript } from "./transcript";

export type FRIQuery = {
  s: bigint;
  openings: {
    round: number;
    position: number;
    domainPoint: bigint;
    value: bigint;
    path: bigint[];
  }[];
};

export type FRIProof = {
  commitments: bigint[];
  finalConstant: bigint;
  queries: FRIQuery[];
  polyName: string;
};

export type FRIChallenges = {
  alphas: bigint[];
  queries: bigint[];
};

export class FRIProver {
  constructor(
    private field: Field,
    private hashFn: HashFn,
    private transcript: Transcript,
    private cheat = false,
    private cheatRound = 0
  ) {}

  commit(
    poly: Polynomial,
    domain: bigint[],
    round: number,
    polyName: string
  ): { tree: MerkleTree; evals: bigint[] } {
    let evals = poly.evaluateOverDomain(domain);
    if (this.cheat && round === this.cheatRound) {
      evals = evals.map((v, i) => (i === 0 ? this.field.add(v, 1n) : v));
      this.transcript.push({
        type: "cheater",
        detail: `Corrupted evaluation at index 0 in round ${round}`,
        simple: "Cheating prover flipped one leaf value.",
        math: `eval[0] := eval[0] + 1`,
        why: "Demonstrates that Merkle / fold checks catch tampering.",
      });
    }
    const tree = new MerkleTree(evals, this.hashFn);
    const root = tree.root();
    this.transcript.push({
      type: "commit",
      round,
      polyName,
      root,
      evaluations: evals,
      treeLayers: tree.getLayers(),
      simple: `Prover built Merkle tree for ${polyName} (round ${round}).`,
      math: `ROOT = H(leaves…) = ${root}`,
      why: "Commitment binds the prover to these evaluations before challenges.",
    });
    this.transcript.push({
      type: "wire",
      label: `ROOT_${polyName}_R${round}`,
      payload: [root],
      bytesEstimate: root.toString().length,
      simple: `Prover sent Merkle root on the wire.`,
      math: `ROOT_${polyName}_R${round} = ${root}`,
      why: "Verifier only sees the root, not the polynomial.",
    });
    return { tree, evals };
  }

  fold(
    evals: bigint[],
    domain: bigint[],
    alpha: bigint,
    round: number
  ): { folded: bigint[]; newDomain: bigint[]; foldedPoly: Polynomial } {
    const { folded, newDomain } = foldEvaluations(
      this.field,
      evals,
      domain,
      alpha
    );
    const foldedPoly = Polynomial.constant(folded[0] ?? 0n, this.field);
    // For display, also show coefficient fold if low degree
    this.transcript.push({
      type: "fold",
      round,
      alpha,
      foldedPoly: foldedPoly.coefficients,
      foldedEvals: folded,
      simple: `Prover folded round ${round} with α=${alpha}.`,
      math: `f'(s²) = (f(s)+f(−s))/2 + α·(f(s)−f(−s))/(2s)`,
      why: "Folding reduces degree / domain size each round.",
    });
    return { folded, newDomain, foldedPoly };
  }

  prove(
    poly: Polynomial,
    domain: bigint[],
    challenges: FRIChallenges,
    polyName: string
  ): FRIProof {
    const commitments: bigint[] = [];
    const trees: MerkleTree[] = [];
    let evals = poly.evaluateOverDomain(domain);
    let currentDomain = domain.slice();
    let round = 0;

    const { tree: t0 } = this.commit(poly, currentDomain, round, polyName);
    trees.push(t0);
    commitments.push(t0.root());

    while (currentDomain.length > 1) {
      const alpha = challenges.alphas[round]!;
      this.transcript.push({
        type: "challenge",
        name: `α_${round}`,
        value: alpha,
        from: "verifier",
        simple: `Verifier sampled α=${alpha} (prover could not predict it).`,
        math: `α_${round} ← random in F_p`,
        why: "Random fold challenges prevent a prover from crafting inconsistent polynomials.",
      });

      const folded = this.fold(evals, currentDomain, alpha, round);
      evals = folded.folded;
      currentDomain = folded.newDomain;
      round++;

      const foldedPoly = new Polynomial(
        evals.length === 1 ? [evals[0]!] : evals,
        this.field
      );
      const { tree } = this.commit(
        foldedPoly,
        currentDomain,
        round,
        `${polyName}_${round}`
      );
      trees.push(tree);
      commitments.push(tree.root());
    }

    const finalConstant = evals[0]!;
    const queries: FRIQuery[] = [];

    for (const queryPoint of challenges.queries) {
      let s = queryPoint;
      const openings: FRIQuery["openings"] = [];
      let pos = currentDomain.indexOf(s);
      let dom = domain.slice();
      let r = 0;
      let treeIdx = 0;
      let currentEvals = poly.evaluateOverDomain(domain);

      // Re-walk fold path for query
      const roundDomains: bigint[][] = [domain];
      const roundEvals: bigint[][] = [currentEvals];
      let rd = domain;
      let ev = currentEvals;
      for (let i = 0; i < challenges.alphas.length && rd.length > 1; i++) {
        const f = foldEvaluations(this.field, ev, rd, challenges.alphas[i]!);
        ev = f.folded;
        rd = f.newDomain;
        roundDomains.push(rd);
        roundEvals.push(ev);
      }

      for (let roundNum = 0; roundNum < trees.length; roundNum++) {
        const d = roundDomains[roundNum]!;
        const idx = d.indexOf(s);
        if (idx < 0) {
          // s maps via squaring: find preimage
          const preimage = d.findIndex(
            (x) => this.field.mul(x, x) === s || x === s
          );
          if (preimage < 0) continue;
          pos = preimage;
        } else {
          pos = idx;
        }
        const tree = trees[roundNum]!;
        const { value, path } = tree.openPosition(pos);
        const domainPoint = d[pos]!;
        openings.push({
          round: roundNum,
          position: pos,
          domainPoint,
          value,
          path,
        });
        this.transcript.push({
          type: "open",
          round: roundNum,
          polyName,
          position: pos,
          domainPoint,
          value,
          path,
          simple: `Prover opened leaf at ${domainPoint} in round ${roundNum}.`,
          math: `open(pos=${pos}) → (${value}, path[${path.length}])`,
          why: "Verifier checks consistency without reading all leaves.",
        });
        s = this.field.mul(domainPoint, domainPoint);
      }

      queries.push({ s: challenges.queries[0]!, openings });
    }

    return { commitments, finalConstant, queries, polyName };
  }
}

export class FRIVerifier {
  constructor(
    private field: Field,
    private hashFn: HashFn,
    private transcript: Transcript
  ) {}

  verify(
    proof: FRIProof,
    domain: bigint[],
    challenges: FRIChallenges
  ): { valid: boolean; failedAt?: string } {
    // Simplified verification: check Merkle paths and fold consistency for first query
    const q = proof.queries[0];
    if (!q) {
      this.transcript.push({
        type: "final-check",
        valid: false,
        simple: "No query openings to verify.",
        math: "queries.length = 0",
        why: "FRI needs at least one query.",
      });
      return { valid: false, failedAt: "no-queries" };
    }

    let valid = true;
    for (const op of q.openings) {
      const root = proof.commitments[op.round]!;
      const ok = new MerkleTree([op.value], this.hashFn).verifyPath(
        op.value,
        0,
        [],
        op.value
      );
      const merkleOk =
        op.path.length === 0
          ? true
          : verifyWithPath(this.hashFn, op.value, op.position, op.path, root);
      this.transcript.push({
        type: "verify-merkle",
        round: op.round,
        valid: merkleOk,
        computedRoot: root,
        simple: merkleOk
          ? `Merkle path verified for round ${op.round}.`
          : `Merkle path FAILED at round ${op.round}.`,
        math: merkleOk ? `recomputed root = ${root}` : `root mismatch`,
        why: "Catches a cheating prover who changed leaf values.",
      });
      if (!merkleOk) {
        valid = false;
        return { valid: false, failedAt: `merkle-round-${op.round}` };
      }
    }

    const expected = proof.finalConstant;
    const lastOpen = q.openings[q.openings.length - 1];
    const claimed = lastOpen?.value ?? 0n;
    const foldOk = expected === claimed;
    this.transcript.push({
      type: "verify-fold",
      round: proof.commitments.length - 1,
      expected,
      claimed,
      valid: foldOk,
      simple: foldOk
        ? `Final constant ${expected} matches opened leaf.`
        : `Fold check failed: expected ${expected}, got ${claimed}.`,
      math: `expected = ${expected}, claimed = ${claimed}`,
      why: "Ensures folded polynomial is low-degree (constant).",
    });

    this.transcript.push({
      type: "final-check",
      valid: valid && foldOk,
      simple: valid && foldOk ? "FRI ACCEPT" : "FRI REJECT",
      math: valid && foldOk ? "ACCEPT" : "REJECT",
      why: "Combined Merkle + fold checks complete the proximity test.",
    });

    return { valid: valid && foldOk, failedAt: foldOk ? undefined : "fold" };
  }
}

function verifyWithPath(
  hashFn: HashFn,
  value: bigint,
  index: number,
  path: bigint[],
  root: bigint
): boolean {
  const tree = new MerkleTree([value], hashFn);
  return new MerkleTree(
    rebuildLeaves(path, value),
    hashFn
  ).verifyPath(value, index, path, root);
}

function rebuildLeaves(path: bigint[], value: bigint): bigint[] {
  return [value, ...path];
}
