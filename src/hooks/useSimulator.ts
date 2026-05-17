"use client";

import { useCallback, useMemo, useState } from "react";
import { runSimulation, type SimulatorConfig, type SimulatorResult } from "@/lib/simulator";
import type { ProtocolEvent, ProtocolPhase } from "@/lib/transcript";
import { eventPhase } from "@/lib/transcript";

export type ViewMode = "simple" | "math" | "why";

export function useSimulator() {
  const [config, setConfig] = useState<SimulatorConfig>({
    mode: "canonical",
    equation: "x*x + x = 12",
    witness: 3n,
    fieldLabel: "F₁₇ (toy)",
    domainSize: 8n,
    blowup: 4,
    numQueries: 1,
    hashMode: "toy",
    cheaterMode: false,
    showAllMath: true,
  });

  const [result, setResult] = useState<SimulatorResult | null>(null);
  const [step, setStep] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>("simple");
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(() => {
    try {
      setError(null);
      const res = runSimulation(config);
      setResult(res);
      setStep(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setResult(null);
    }
  }, [config]);

  const events = result?.transcript.events ?? [];
  const currentEvent: ProtocolEvent | null = events[step] ?? null;

  const goNext = () => setStep((s) => Math.min(s + 1, Math.max(0, events.length - 1)));
  const goPrev = () => setStep((s) => Math.max(0, s - 1));
  const replay = () => {
    setStep(0);
    run();
  };

  const jumpToPhase = (phase: ProtocolPhase) => {
    const idx = events.findIndex((e) => eventPhase(e) === phase);
    if (idx >= 0) setStep(idx);
  };

  const updateConfig = useCallback(
    (patch: Partial<SimulatorConfig>) => setConfig((c) => ({ ...c, ...patch })),
    []
  );

  const stateSnapshot = useMemo(() => {
    if (!result) return null;
    const slice = events.slice(0, step + 1);
    let activePoly = "—";
    let roots: bigint[] = [];
    let alpha: bigint | null = null;
    let queryS: bigint | null = null;
    let treeLayers: bigint[][] | undefined;
    let evaluations: bigint[] | undefined;
    let highlightPath: number[] = [];

    for (const e of slice) {
      if (e.type === "qap") activePoly = e.polynomials.A ?? activePoly;
      if (e.type === "commit") {
        roots = [...roots, e.root];
        treeLayers = e.treeLayers;
        evaluations = e.evaluations;
      }
      if (e.type === "challenge" && e.name.startsWith("α")) alpha = e.value;
      if (e.type === "challenge" && e.name === "s") queryS = e.value;
      if (e.type === "open") highlightPath = [e.position];
    }

    return {
      activePoly,
      roots,
      alpha,
      queryS,
      treeLayers,
      evaluations,
      highlightPath,
      verification: result.verification,
      stats: result.stats,
      domain: result.domain,
      polynomials: result.polynomials,
      evaluationsMap: result.evaluations,
    };
  }, [result, events, step]);

  return {
    config,
    updateConfig,
    result,
    run,
    error,
    step,
    events,
    currentEvent,
    goNext,
    goPrev,
    replay,
    jumpToPhase,
    viewMode,
    setViewMode,
    stateSnapshot,
    totalSteps: events.length,
  };
}
