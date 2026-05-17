"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function StatsPanel({
  stats,
  cheaterMode,
}: {
  stats?: {
    bytesOnWire: number;
    leavesOpened: number;
    totalLeaves: number;
    catchPerQuery: number;
    cumulativeCatch: number;
  };
  cheaterMode: boolean;
}) {
  if (!stats) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Protocol statistics</CardTitle>
      </CardHeader>
      <CardContent className="text-sm space-y-1 font-mono">
        <p>Bytes on wire (est.): {stats.bytesOnWire}</p>
        <p>
          Leaves opened: {stats.leavesOpened} / {stats.totalLeaves}
        </p>
        <p>Catch prob. per query: {(stats.catchPerQuery * 100).toFixed(1)}%</p>
        <p>
          Cumulative catch ({stats.totalLeaves > 0 ? "blowup model" : ""}):{" "}
          {(stats.cumulativeCatch * 100).toFixed(1)}%
        </p>
        {cheaterMode && (
          <p className="text-red-600 dark:text-red-400 pt-1">
            Cheater mode: expect REJECT when queried leaf was tampered.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
