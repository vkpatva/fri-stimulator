"use client";

import { formatPoly } from "@/lib/r1cs";
import type { Polynomial } from "@/lib/polynomial";

export default function PolynomialView({
  polynomials,
  activeName,
}: {
  polynomials?: Record<string, Polynomial>;
  activeName?: string;
}) {
  if (!polynomials) {
    return <p className="text-sm text-muted-foreground">Run simulation to see polynomials.</p>;
  }

  return (
    <ul className="space-y-2 text-sm font-mono">
      {Object.entries(polynomials).map(([name, p]) => (
        <li
          key={name}
          className={name === activeName?.charAt(0) || name === "A" && activeName?.includes("A")
            ? "text-primary font-semibold"
            : ""}
        >
          <span className="text-muted-foreground">{name}(x) =</span> {formatPoly(p)}
        </li>
      ))}
    </ul>
  );
}
