"use client";

import type { ProtocolEvent } from "@/lib/transcript";
import type { ViewMode } from "@/hooks/useSimulator";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function actorStyle(e: ProtocolEvent): {
  border: string;
  badge: string;
  label: string;
} {
  if (e.type === "wire") {
    return {
      border: "border-orange-400 bg-orange-50/80 dark:bg-orange-950/30",
      badge: "bg-orange-500",
      label: "WIRE",
    };
  }
  if (e.type === "challenge") {
    return {
      border: "border-green-400 bg-green-50/80 dark:bg-green-950/30",
      badge: "bg-green-600",
      label: "VERIFIER",
    };
  }
  if (e.type === "cheater") {
    return {
      border: "border-red-500 bg-red-50/80",
      badge: "bg-red-600",
      label: "CHEATER",
    };
  }
  if (
    e.type === "verify-merkle" ||
    e.type === "verify-fold" ||
    e.type === "final-check"
  ) {
    return {
      border: "border-green-300 bg-green-50/50",
      badge: "bg-green-700",
      label: "VERIFIER",
    };
  }
  if (e.type === "commit" || e.type === "fold" || e.type === "open") {
    return {
      border: "border-blue-400 bg-blue-50/80 dark:bg-blue-950/30",
      badge: "bg-blue-600",
      label: "PROVER",
    };
  }
  return {
    border: "border-border bg-muted/40",
    badge: "bg-muted-foreground",
    label: "SETUP",
  };
}

function bodyFor(e: ProtocolEvent, mode: ViewMode): string {
  return mode === "math" ? e.math : mode === "why" ? e.why : e.simple;
}

export default function ProtocolEventCard({
  event,
  active,
  viewMode,
}: {
  event: ProtocolEvent;
  active: boolean;
  viewMode: ViewMode;
}) {
  const style = actorStyle(event);
  const isPrivate =
    event.type === "commit" && event.evaluations !== undefined;
  const isWire = event.type === "wire";

  return (
    <Card
      className={`transition-all ${style.border} ${active ? "ring-2 ring-primary scale-[1.01]" : "opacity-70"}`}
    >
      <CardHeader className="py-2 px-3 flex flex-row items-center gap-2">
        <Badge className={style.badge}>{style.label}</Badge>
        {isPrivate && (
          <Badge variant="outline" className="text-xs">
            🔒 PRIVATE
          </Badge>
        )}
        {isWire && (
          <Badge variant="outline" className="text-xs text-orange-700">
            📡 ON WIRE
          </Badge>
        )}
        <CardTitle className="text-sm font-medium capitalize">
          {event.type.replace("-", " ")}
        </CardTitle>
      </CardHeader>
      <CardContent className="px-3 pb-3 text-sm font-mono">
        {bodyFor(event, viewMode)}
      </CardContent>
    </Card>
  );
}
