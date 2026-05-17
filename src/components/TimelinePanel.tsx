"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ProtocolEventCard from "@/components/ProtocolEventCard";
import type { ProtocolEvent, ProtocolPhase } from "@/lib/transcript";
import type { ViewMode } from "@/hooks/useSimulator";

type Props = {
  events: ProtocolEvent[];
  step: number;
  currentEvent: ProtocolEvent | null;
  viewMode: ViewMode;
  setViewMode: (v: ViewMode) => void;
  goNext: () => void;
  goPrev: () => void;
  replay: () => void;
  jumpToPhase: (p: ProtocolPhase) => void;
  totalSteps: number;
};

const PHASES: ProtocolPhase[] = ["setup", "commit", "fold", "query", "verify"];

export default function TimelinePanel({
  events,
  step,
  currentEvent,
  viewMode,
  setViewMode,
  goNext,
  goPrev,
  replay,
  jumpToPhase,
  totalSteps,
}: Props) {
  return (
    <Card className="h-full flex flex-col min-h-0">
      <CardHeader className="pb-2 shrink-0">
        <CardTitle className="flex items-center justify-between gap-2">
          <span>Protocol timeline</span>
          <span className="text-xs font-normal text-muted-foreground">
            {totalSteps ? step + 1 : 0} / {totalSteps}
          </span>
        </CardTitle>
        <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as ViewMode)}>
          <TabsList>
            <TabsTrigger value="simple">Simple</TabsTrigger>
            <TabsTrigger value="math">Math</TabsTrigger>
            <TabsTrigger value="why">Why?</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap gap-1 pt-2">
          {PHASES.map((p) => (
            <Button
              key={p}
              variant="outline"
              size="sm"
              className="text-xs capitalize"
              onClick={() => jumpToPhase(p)}
            >
              {p}
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="flex-1 min-h-0 flex flex-col gap-3">
        <ScrollArea className="flex-1 pr-3">
          <div className="space-y-2">
            {events.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Click Run simulation to generate events.
              </p>
            )}
            {events.map((e, i) => (
              <ProtocolEventCard
                key={i}
                event={e}
                active={i === step}
                viewMode={viewMode}
              />
            ))}
          </div>
        </ScrollArea>
        {currentEvent && (
          <div className="shrink-0 p-2 rounded-md bg-muted/50 text-sm border">
            <strong>Now:</strong>{" "}
            {viewMode === "simple"
              ? currentEvent.simple
              : viewMode === "math"
                ? currentEvent.math
                : currentEvent.why}
          </div>
        )}
        <div className="flex gap-2 shrink-0">
          <Button variant="outline" onClick={goPrev} disabled={step <= 0}>
            Previous
          </Button>
          <Button onClick={goNext} disabled={step >= totalSteps - 1}>
            Next
          </Button>
          <Button variant="secondary" onClick={replay}>
            Replay
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
