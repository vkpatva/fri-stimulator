"use client";

import InputPanel from "@/components/InputPanel";
import TimelinePanel from "@/components/TimelinePanel";
import StatePanel from "@/components/StatePanel";
import { useSimulator } from "@/hooks/useSimulator";

export default function Home() {
  const sim = useSimulator();

  return (
    <main className="min-h-screen flex flex-col">
      <header className="border-b px-4 py-3 bg-card">
        <h1 className="text-xl font-semibold tracking-tight">
          FRI Protocol Simulator
        </h1>
        <p className="text-sm text-muted-foreground max-w-3xl">
          Interactive Fast Reed–Solomon IOP of Proximity. Every prover step, verifier
          challenge, and wire message is traceable — built for learning, not production.
        </p>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4 p-4 min-h-0">
        <div className="min-h-[320px]">
          <InputPanel
            config={sim.config}
            updateConfig={sim.updateConfig}
            onRun={sim.run}
            error={sim.error}
          />
        </div>
        <div className="min-h-[480px] lg:min-h-0">
          <TimelinePanel
            events={sim.events}
            step={sim.step}
            currentEvent={sim.currentEvent}
            viewMode={sim.viewMode}
            setViewMode={sim.setViewMode}
            goNext={sim.goNext}
            goPrev={sim.goPrev}
            replay={sim.replay}
            jumpToPhase={sim.jumpToPhase}
            totalSteps={sim.totalSteps}
          />
        </div>
        <div className="min-h-[320px]">
          <StatePanel
            snapshot={sim.stateSnapshot}
            cheaterMode={sim.config.cheaterMode}
          />
        </div>
      </div>
    </main>
  );
}
