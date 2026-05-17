# FRI Protocol Simulator

Interactive educational web app for the **Fast Reed-Solomon IOP of Proximity (FRI)**. Step through commitments, folding, queries, and verification with traceable numbers in 𝔽_p.

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Use **Canonical** mode to reproduce the spec test case (x² + x = 12, x = 3, F₁₇).

## Tests

```bash
npm test
```

## Stack

- Next.js (App Router) + TypeScript
- Tailwind CSS + shadcn/ui
- Pure bigint field arithmetic (no external math libs)

## Canonical example

| Item | Value |
|------|--------|
| A(x) | 9x − 6 |
| Domain D₀ | {1, 2, 4, 8, 16, 15, 13, 9} |
| Fold α | 3 → A₁ constant 4 |
| Query s | 2 → open A(2)=12, partner 10, A₁(4)=4 |

Toggle **Cheating prover** to see verification fail on the tampered leaf.
