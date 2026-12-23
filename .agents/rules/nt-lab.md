---
trigger: glob
globs: "src/lib/nt/**, src/components/interactive/nt/**, src/pages/lab/number-theory/**, docs/nt-lab-SPEC.md"
description: "Strict purity, fuzz-testing, Oracle conservation, and Astro blog compatibility rules for the Number Theory Lab."
---

# Number Theory Lab Engineering Rules

## 1. Source of Truth & Sandbox Boundary
- Always read `docs/nt-lab-SPEC.md` before planning or implementing any feature in this module.
- Keep ALL pure math, AST, DSL, and visualization frame logic inside `src/lib/nt/` with ZERO imports from `react`, `astro`, `window`, or `document`.
- Do NOT modify existing blog layouts (`BaseLayout`, `NoteLayout`, `WritingLayout`, `GardenLayout`, `ProjectLayout`) or unrelated content files.

## 2. Numerical Safety & Web Worker Enforcement
- Never run 10^18 `BigInt` algorithms synchronously on the main UI thread. Route all practical verifier computations through `src/lib/nt/bigint/worker.ts` with a 3000ms timeout and explicit Abort/cancel handling.
- Enforce hard memory caps on browser-side sieves/tables (e.g., max sieve limit `2_000_000`) and return clean structured error messages instead of crashing the tab.
- Every algorithm in `src/lib/nt/bigint/` MUST be verified with deterministic seeded differential fuzz tests against a brute-force oracle in Vitest.

## 3. SPNF Puzzle & Semantic Formula Rules
- NEVER bypass the numerical Oracle (`src/lib/nt/spnf/oracle.ts`) during tactic transitions. Every tactic must preserve exact numerical equivalence across all sample test pairs.
- NEVER hardcode per-level step scripts in UI or tactics; win detection must derive solely from AST structure + `{ precomp, query }` complexity evaluation.
- In `SemanticFormula.tsx`, use `katex.renderToString` strictly for leaf math symbols/operators so every AST node retains an exact, non-overlapping React hitbox and supports `AstBreadcrumb` parent selection.

## 4. Safe DSL Execution
- NEVER use `eval()`, `new Function()`, or dynamic script injection for V1 DSL evaluation.
- Guard DSL evaluation against division by zero, excessive exponentiation, and oversized loops.

## 5. Theme & Blog Compatibility
- Consume ONLY semantic CSS custom properties from `src/styles/tokens.css` (`--bg-canvas`, `--bg-surface`, `--border-subtle`, `--text-primary`, `--text-muted`, `--accent`, `--accent-secondary`, `--accent-signal`).
- Every module component MUST accept `mode?: 'full' | 'compact'` and clean up Workers, `MutationObserver`, and `requestAnimationFrame` on unmount.
- Always run `npm run test`, `ASTRO_TELEMETRY_DISABLED=1 npx astro check`, and `ASTRO_TELEMETRY_DISABLED=1 npm run build` before marking any milestone done.