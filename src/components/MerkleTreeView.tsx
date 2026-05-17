"use client";

export default function MerkleTreeView({
  layers,
  highlightIndex,
}: {
  layers?: bigint[][];
  highlightIndex?: number;
}) {
  if (!layers?.length) {
    return (
      <p className="text-sm text-muted-foreground">No Merkle tree at this step.</p>
    );
  }

  return (
    <div className="overflow-x-auto text-xs font-mono space-y-2">
      {[...layers].reverse().map((layer, li) => {
        const level = layers.length - 1 - li;
        const isLeaf = level === 0;
        return (
          <div key={level} className="flex flex-wrap justify-center gap-1">
            {layer.map((v, i) => {
              const hl = isLeaf && highlightIndex === i;
              return (
                <span
                  key={`${level}-${i}`}
                  className={`rounded px-1.5 py-0.5 border transition-all duration-300 ${
                    hl
                      ? "bg-amber-200 border-amber-500 ring-2 ring-amber-400"
                      : level === layers.length - 1
                        ? "bg-primary text-primary-foreground font-semibold"
                        : "bg-muted"
                  }`}
                >
                  {v.toString()}
                </span>
              );
            })}
          </div>
        );
      })}
      <p className="text-center text-muted-foreground pt-1">
        ROOT = {layers[layers.length - 1]![0]!.toString()}
      </p>
    </div>
  );
}
