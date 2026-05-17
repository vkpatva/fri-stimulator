import { describe, it, expect } from "vitest";
import { runSimulation } from "./simulator";

describe("runSimulation", () => {
  it("canonical example accepts honest prover", () => {
    const result = runSimulation({
      mode: "canonical",
      fieldLabel: "F₁₇ (toy)",
      domainSize: 8n,
      blowup: 4,
      numQueries: 1,
      hashMode: "toy",
      cheaterMode: false,
      showAllMath: true,
    });
    expect(result.verification.valid).toBe(true);
    expect(result.evaluations.A).toEqual([
      3n, 12n, 13n, 15n, 2n, 10n, 9n, 7n,
    ]);
  });

  it("cheater mode rejects", () => {
    const result = runSimulation({
      mode: "canonical",
      fieldLabel: "F₁₇ (toy)",
      domainSize: 8n,
      blowup: 4,
      numQueries: 1,
      hashMode: "toy",
      cheaterMode: true,
      showAllMath: true,
    });
    expect(result.verification.valid).toBe(false);
  });
});
