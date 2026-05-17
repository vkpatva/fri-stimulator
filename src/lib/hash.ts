/**
 * Toy hash for traceable Merkle paths (educational default).
 * H(x₀,…,xₖ) = (Σ xᵢ·(7+6i) + 11) mod 1000
 */
export function toyHash(...args: bigint[]): bigint {
  return (
    args.reduce((acc, x, i) => acc + x * BigInt(7 + i * 6), 0n) + 11n
  ) % 1000n;
}

/** Production-style SHA-256 truncated to bigint (demonstration only). */
export async function sha256Hash(...args: bigint[]): Promise<bigint> {
  const enc = new TextEncoder();
  const payload = args.map((x) => x.toString()).join("|");
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(payload));
  const bytes = new Uint8Array(buf);
  let h = 0n;
  for (let i = 0; i < 8; i++) h = (h << 8n) | BigInt(bytes[i]!);
  return h;
}

export type HashFn = (...args: bigint[]) => bigint;

export function getHashFn(mode: "toy" | "sha256", sha256Sync?: bigint): HashFn {
  if (mode === "toy") return toyHash;
  if (sha256Sync !== undefined) {
    const fixed = sha256Sync;
    return () => fixed;
  }
  return toyHash;
}

/** Estimate bytes on the wire for a bigint (decimal string). */
export function estimateBytes(...values: bigint[]): number {
  return values.reduce((n, v) => n + v.toString().length, 0);
}
