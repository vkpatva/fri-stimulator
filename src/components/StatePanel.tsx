"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import MerkleTreeView from "@/components/MerkleTreeView";
import PolynomialView from "@/components/PolynomialView";
import StatsPanel from "@/components/StatsPanel";
import GreekTooltip from "@/components/GreekTooltip";
import type { useSimulator } from "@/hooks/useSimulator";

type Snapshot = NonNullable<
  ReturnType<typeof useSimulator>["stateSnapshot"]
>;

export default function StatePanel({
  snapshot,
  cheaterMode,
}: {
  snapshot: Snapshot | null;
  cheaterMode: boolean;
}) {
  if (!snapshot) {
    return (
      <Card className="h-full">
        <CardContent className="pt-6 text-sm text-muted-foreground">
          Current protocol state appears here after you run the simulation.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4 h-full overflow-y-auto">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Active polynomial</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="font-mono text-sm">{snapshot.activePoly}</p>
          <PolynomialView polynomials={snapshot.polynomials} activeName="A" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Merkle tree</CardTitle>
        </CardHeader>
        <CardContent>
          <MerkleTreeView
            layers={snapshot.treeLayers}
            highlightIndex={snapshot.highlightPath[0]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Public state</CardTitle>
        </CardHeader>
        <CardContent className="text-sm font-mono space-y-1">
          {snapshot.alpha !== null && (
            <p>
              <GreekTooltip symbol="α" />: {snapshot.alpha.toString()}
            </p>
          )}
          {snapshot.queryS !== null && (
            <p>
              <GreekTooltip symbol="s" />: {snapshot.queryS.toString()}
            </p>
          )}
          <p className="text-muted-foreground">Domain D₀:</p>
          <p className="text-xs break-all">
            {`{${snapshot.domain.map((x) => x.toString()).join(", ")}}`}
          </p>
          <p className="pt-1">Merkle roots:</p>
          {snapshot.roots.map((r, i) => (
            <Badge key={i} variant="outline" className="mr-1 font-mono">
              C{i}={r.toString()}
            </Badge>
          ))}
          <p className="pt-2">
            Status:{" "}
            <span
              className={
                snapshot.verification.valid ? "text-green-600" : "text-red-600"
              }
            >
              {snapshot.verification.valid ? "ACCEPT" : "REJECT"}
              {snapshot.verification.failedAt
                ? ` @ ${snapshot.verification.failedAt}`
                : ""}
            </span>
          </p>
        </CardContent>
      </Card>

      {snapshot.evaluations && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-1">
              🔒 PRIVATE evaluations
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs font-mono opacity-80">
            A: [{snapshot.evaluations.slice(0, 8).join(", ")}]
          </CardContent>
        </Card>
      )}

      <StatsPanel stats={snapshot.stats} cheaterMode={cheaterMode} />
    </div>
  );
}
