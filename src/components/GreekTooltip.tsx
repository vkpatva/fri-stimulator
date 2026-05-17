"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const GREEK: Record<string, string> = {
  ω: "Root of unity generating the evaluation domain D = {ω⁰, ω¹, …}.",
  α: "Verifier’s random fold challenge; prover must fold evaluations with this scalar.",
  τ: "Structured reference string point in polynomial commitment schemes (not used in FRI).",
  s: "Query point in D; verifier asks prover to open the Merkle leaf at s.",
};

export default function GreekTooltip({
  symbol,
  children,
}: {
  symbol: string;
  children?: React.ReactNode;
}) {
  const tip = GREEK[symbol] ?? symbol;
  return (
    <Tooltip>
      <TooltipTrigger className="cursor-help border-b border-dotted border-muted-foreground">
        {children ?? symbol}
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">{tip}</TooltipContent>
    </Tooltip>
  );
}
