import type { HashFn } from "./hash";

/**
 * Binary Merkle tree over leaf values (bottom-up pairing).
 */
export class MerkleTree {
  private readonly layers: bigint[][];

  constructor(
    values: bigint[],
    private readonly hashFn: HashFn
  ) {
    if (values.length === 0) throw new Error("Merkle tree requires at least one leaf");
    if (values.length & (values.length - 1)) {
      throw new Error("Leaf count must be a power of 2");
    }
    this.layers = [values.slice()];
    let current = this.layers[0]!;
    while (current.length > 1) {
      const next: bigint[] = [];
      for (let i = 0; i < current.length; i += 2) {
        next.push(this.hashFn(current[i]!, current[i + 1]!));
      }
      this.layers.push(next);
      current = next;
    }
  }

  root(): bigint {
    const top = this.layers[this.layers.length - 1];
    return top![0]!;
  }

  getLayers(): bigint[][] {
    return this.layers.map((l) => l.slice());
  }

  openPosition(index: number): { value: bigint; path: bigint[]; siblings: number[] } {
    if (index < 0 || index >= this.layers[0]!.length) {
      throw new Error(`Index ${index} out of range`);
    }
    const path: bigint[] = [];
    const siblings: number[] = [];
    let idx = index;
    for (let level = 0; level < this.layers.length - 1; level++) {
      const layer = this.layers[level]!;
      const sib = idx % 2 === 0 ? idx + 1 : idx - 1;
      path.push(layer[sib]!);
      siblings.push(sib);
      idx = Math.floor(idx / 2);
    }
    return { value: this.layers[0]![index]!, path, siblings };
  }

  verifyPath(
    value: bigint,
    index: number,
    path: bigint[],
    root: bigint
  ): boolean {
    let idx = index;
    let acc = value;
    for (let i = 0; i < path.length; i++) {
      const sib = path[i]!;
      acc = idx % 2 === 0 ? this.hashFn(acc, sib) : this.hashFn(sib, acc);
      idx = Math.floor(idx / 2);
    }
    return acc === root;
  }
}
