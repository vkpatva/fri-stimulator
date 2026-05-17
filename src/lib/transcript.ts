/** Protocol event stream consumed by the UI timeline. */
export type ProtocolEvent =
  | {
      type: "setup";
      field: bigint;
      domain: bigint[];
      omega: bigint;
      simple: string;
      math: string;
      why: string;
    }
  | {
      type: "r1cs";
      A: bigint[][];
      B: bigint[][];
      C: bigint[][];
      witness: bigint[];
      simple: string;
      math: string;
      why: string;
    }
  | {
      type: "qap";
      names: string[];
      polynomials: Record<string, string>;
      evaluations: Record<string, bigint[]>;
      simple: string;
      math: string;
      why: string;
    }
  | {
      type: "commit";
      round: number;
      polyName: string;
      root: bigint;
      evaluations?: bigint[];
      treeLayers?: bigint[][];
      simple: string;
      math: string;
      why: string;
    }
  | {
      type: "fold";
      round: number;
      alpha: bigint;
      foldedPoly: bigint[];
      foldedEvals: bigint[];
      simple: string;
      math: string;
      why: string;
    }
  | {
      type: "challenge";
      name: string;
      value: bigint;
      from: "verifier";
      simple: string;
      math: string;
      why: string;
    }
  | {
      type: "wire";
      label: string;
      payload: bigint[];
      bytesEstimate: number;
      simple: string;
      math: string;
      why: string;
    }
  | {
      type: "open";
      round: number;
      polyName: string;
      position: number;
      domainPoint: bigint;
      value: bigint;
      path: bigint[];
      simple: string;
      math: string;
      why: string;
    }
  | {
      type: "verify-merkle";
      round: number;
      valid: boolean;
      computedRoot: bigint;
      simple: string;
      math: string;
      why: string;
    }
  | {
      type: "verify-fold";
      round: number;
      expected: bigint;
      claimed: bigint;
      valid: boolean;
      simple: string;
      math: string;
      why: string;
    }
  | {
      type: "final-check";
      valid: boolean;
      simple: string;
      math: string;
      why: string;
    }
  | {
      type: "cheater";
      detail: string;
      simple: string;
      math: string;
      why: string;
    };

export type ProtocolPhase = "setup" | "commit" | "fold" | "query" | "verify";

export function eventPhase(e: ProtocolEvent): ProtocolPhase {
  switch (e.type) {
    case "setup":
    case "r1cs":
    case "qap":
      return "setup";
    case "commit":
      return "commit";
    case "fold":
    case "challenge":
      return e.type === "challenge" && e.name.startsWith("s")
        ? "query"
        : "fold";
    case "wire":
      return "commit";
    case "open":
      return "query";
    case "verify-merkle":
    case "verify-fold":
    case "final-check":
    case "cheater":
      return "verify";
    default:
      return "setup";
  }
}

export class Transcript {
  events: ProtocolEvent[] = [];

  push(e: ProtocolEvent): void {
    this.events.push(e);
  }

  clear(): void {
    this.events = [];
  }
}
