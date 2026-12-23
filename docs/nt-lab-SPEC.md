# SPEC: OI / ICPC Interactive Number Theory Lab (V1)

## 1. Overview & Blog Integration Contract
An interactive, zero-backend number theory laboratory natively integrated into the existing Astro 6 + Tailwind v4 + React personal blog.

### Core Compatibility Constraints
- **Zero iframe overhead internally**: All interactive modules live as React Islands under `src/components/interactive/nt/` and consume the blog's existing `src/styles/tokens.css` (Precision Kinetic Lab: dark-first obsidian slate, cyan `#38BDF8` + indigo `#6366F1` accents, orange `#F97316` signal dots, 1px hairline borders).
- **Zero JS on static pages**: Pure Markdown/MDX articles ship 0 KB client JS unless an NT component is explicitly imported with `client:visible`.
- **Dual-Mode Embeddability**: Every module exports a React component accepting `mode?: 'full' | 'compact'` plus optional initial parameters (e.g., `initialN`, `initialLevel`), allowing seamless embedding inside `src/content/notes/*.mdx` or full-viewport usage inside `CanvasLayout.astro`.
- **Standalone Purity**: All mathematical logic, AST rewriting, DSL parsing, and visualization frame computation MUST live in `src/lib/nt/` with ZERO imports from Astro, React, or DOM APIs, ensuring 100% Node/Vitest testability and effortless future extraction.
- **No Blog Regression**: Do NOT alter existing blog layouts (`BaseLayout`, `NoteLayout`, `WritingLayout`, `GardenLayout`, `ProjectLayout`) or unrelated content collections. Only add routes under `src/pages/lab/number-theory/` and register an entry in `src/content/lab/`.

---

## 2. Directory Layout (Hard Sandbox Boundary)

    src/
    ├── lib/nt/                          # PURE TypeScript kernel (zero DOM/React/Astro imports)
    │   ├── bigint/
    │   │   ├── algorithms.ts            # 10^18 BigInt: sieve, divisorBlocks, exGcd, crt, exCrt
    │   │   ├── pitfalls.ts              # Dynamic Pitfall Inspector (int64 overflow, non-coprime, edge flags)
    │   │   ├── algorithms.test.ts       # Property-based fuzzing vs brute-force oracles
    │   │   ├── worker.ts                # Web Worker wrapper (3s timeout, Abort support)
    │   │   └── client.ts                # Main-thread async bridge for React Islands
    │   ├── viz/
    │   │   ├── sieve-stepper.ts         # Eratosthenes vs Euler linear sieve frame state machine (phi/mu)
    │   │   ├── divisor-blocks.ts        # Hyperbola step & [l, r] jump frame state machine
    │   │   ├── crt-grid.ts              # Z_{mn} <-> Z_m x Z_n 2D torus/wrap trajectory + exGCD lattice
    │   │   └── viz.test.ts              # Invariant & boundary tests for all frame generators
    │   ├── spnf/
    │   │   ├── ast.ts                   # Sum-Product Normal Form (SPNF) types & structural helpers
    │   │   ├── normalizer.ts            # Auto-normalizer (flatten Prod, fold nested floors, strip 1s)
    │   │   ├── oracle.ts                # Exact numerical evaluator across multi-sample test vectors
    │   │   ├── complexity.ts            # Dual complexity estimator: { precomp, query }
    │   │   ├── tactics.ts               # 10 core rewrite tactics with match predicates & transforms
    │   │   ├── levels.ts                # 6 progressive classic OI Mobius inversion levels
    │   │   └── spnf.test.ts             # Oracle conservation tests + automated full-solve regression for all 6 levels
    │   └── dsl/
    │       ├── types.ts                 # Abstract ArithmeticFunctionSource (V1: 'dsl', V2-ready: 'js')
    │       ├── parser.ts                # Safe recursive-descent math DSL parser & evaluator
    │       ├── analyzer.ts              # Multiplicative check (lex-min counterexample), f(p^k) table, Mobius inversion, Dujiao dictionary matcher
    │       └── dsl.test.ts              # Known arithmetic identities, counterexample accuracy, Dujiao pairing tests
    ├── components/interactive/nt/       # React Islands (theme-aware via CSS vars + MutationObserver)
    │   ├── shared/
    │   │   ├── NtCardFrame.tsx          # Unified Precision Lab container, mode switch, copy-MDX snippet helper
    │   │   ├── PitfallBanner.tsx        # Dynamic red/amber warning bar for 10^18 BigInt edge cases
    │   │   └── themeHook.ts             # Shared getComputedStyle + MutationObserver hook for Canvas/SVG
    │   ├── dag/NtDagHub.tsx             # Interactive knowledge dependency DAG navigation
    │   ├── sieve/SieveLab.tsx           # Eratosthenes vs Euler dual-mode lab
    │   ├── blocks/DivisorBlockLab.tsx   # Divisor block dual-mode lab
    │   ├── crt/CrtLab.tsx               # exGCD + CRT / exCRT 2D grid + 10^18 verifier
    │   ├── mobius/
    │   │   ├── SemanticFormula.tsx      # Scheme A: React Semantic Formula Tree (KaTeX leaf atoms only)
    │   │   ├── AstBreadcrumb.tsx        # Synced parent-chain selector below formula for effortless nesting selection
    │   │   └── MobiusGame.tsx           # Full puzzle game with tactic deck, dual complexity gauge, progressive hints
    │   └── inspector/
    │       └── FunctionInspector.tsx    # Math DSL input + multiplicative health check + f(p^k) + Dujiao pairing
    └── pages/lab/number-theory/
        ├── index.astro                  # DAG hub page (CanvasLayout)
        └── [module].astro               # Dedicated full-screen route for each V1 module

---

## 3. V1 Module Specifications

### 3.1 Knowledge Dependency DAG Hub (`/lab/number-theory`)
- Renders an interactive directed acyclic graph showing prerequisite edges across OI number theory:
  - **V1 Active Nodes** (clickable): `sieve` (Sieve Duel), `blocks` (Divisor Blocks), `crt` (exGCD & CRT/exCRT), `mobius` (Mobius Tactics Puzzle), `inspector` (Arithmetic Function Inspector).
  - **V2 Planned Nodes** (visually muted, non-blocking roadmap badges): `mod-xray` (Modular & Multiplicative Group X-Ray), `pollard-rho` (Pollard-Rho Dual Projection), `bsgs` (BSGS / exBSGS), `dirichlet-grid` (2D Prime-Exponent Grid), `bm-probe` (Sequence & BM Probe).
- Displays local completion/exploration progress from `localStorage` under `blog_lab_v1:nt:*`.

### 3.2 Algorithm Anatomy & Visualization Labs (Dual-Mode)
Every visualizer supports two tabs:
- **Mode 1: Visual Stepper** (small teaching scale, play/pause, step forward/back, speed slider, keyboard shortcuts, Canvas/SVG using CSS custom properties).
- **Mode 2: 10^18 BigInt Verifier** (executed strictly in Web Worker with 3s timeout & abort button, step-by-step derivation log, dynamic **Pitfall Inspector** warnings, and copyable C++20 reference template).

#### Module A: Eratosthenes vs. Euler Linear Sieve (`sieve`)
- **Visual Mode** ($N \in [10, 120]$): Side-by-side grid showing composite hit counts (heatmap of redundant markings in Eratosthenes vs. strictly 1 hit per composite in Euler).
- Highlight the exact frame where `i % p == 0` triggers `break` in Euler sieve, annotating the minimal prime factor (`lpf`) invariant.
- Optional toggle to watch $\varphi(n)$ and $\mu(n)$ compute synchronously across the 3 branches (`prime`, `i % p != 0`, `i % p == 0`).
- **BigInt/Practical Mode**: Segmented/range prime & Euler sieve benchmark up to safe browser memory caps (hard cap $N \le 2\times 10^6$ in Worker), displaying prime count, $\sum \mu$, $\sum \varphi$.

#### Module B: Divisor Blocks / 数论分块 (`blocks`)
- **Visual Mode** ($N \in [6, 80]$, optional dual-parameter $N, M$): Plots $y = \lfloor N / x \rfloor$ discrete bars overlaid with continuous hyperbola $y = N / x$.
- Animates pointer jump $l \to r = \lfloor N / \lfloor N / l \rfloor \rfloor$ (or $\min(\lfloor N/\lfloor N/l\rfloor\rfloor, \lfloor M/\lfloor M/l\rfloor\rfloor)$), merging equal-height blocks visually and displaying block count vs. the $2\sqrt{N}$ theoretical bound.
- **BigInt Mode** ($N, M \le 10^{18}$): Computes exact $\sum_{i=1}^n \lfloor n/i \rfloor$ (with $10^9+7$ mod option) or inspects the first/last $K$ blocks and exact total block count (hard guard if $\sqrt{N} > 10^7$ triggers safe sampling/warning).

#### Module C: exGCD & CRT / exCRT (`crt`)
- **Visual Mode**:
  - Tab 1 (`exGCD`): Plots integer lattice points along $ax + by = c$, highlighting fundamental solution $(x_0, y_0)$, step vector $(+b/g, -a/g)$, minimal non-negative $x$, and first-quadrant solution count.
  - Tab 2 (`CRT / exCRT 2D Grid`): Visualizes $m \times n$ grid ($m, n \le 16$) tracing diagonal wrap-around trajectory $t \mapsto (t \bmod m, t \bmod n)$. Clearly contrasts **coprime** (visits all $mn$ cells) vs. **non-coprime** (closes early at $\mathrm{lcm}(m,n)$, showing unreachable residue classes when $a_1 \not\equiv a_2 \pmod{\gcd(m,n)}$).
- **BigInt Mode** ($10^{18}$): Multi-equation exCRT solver showing iterative pairwise merging.
  - **Pitfall Inspector**: Flags `int64` intermediate overflow risk whenever $\mathrm{lcm} \times \text{coeff} > 2^{63}-1$ (recommending `__int128` / mul-mod), and explicitly highlights contradiction witness $\gcd(m_1, m_2) \nmid (a_2 - a_1)$.

---

### 3.3 "Mobius Tactics" Formula Puzzle Game (`mobius`)

#### A. Restricted SPNF AST (`src/lib/nt/spnf/ast.ts`)
All expressions conform strictly to Sum-Product Normal Form:
- `SumNode`: `{ kind: 'sum', id, variable, domain: Range | Divisors | Primes, guards: Guard[], body: ProdNode }`
- `ProdNode`: `{ kind: 'prod', id, factors: Factor[] }` (always flattened; removes unit `1`)
- `Factor`:
  - `PrimCall` (`mu`, `phi`, `id`, `id2`, `eps`, `one`, `d`, `sigma`, `gcd`, `lcm`)
  - `FoldedConv` (named precomputable convolution $h(T) = (f * g)(T)$ with provenance metadata)
  - `ClosedSum` (`S0(U) = U`, `S1(U) = U(U+1)/2`, `S2(U) = U(U+1)(2U+1)/6`, `D(U) = sum_{x=1}^U floor(U/x)`)
  - `IntAtom` (constants, loop vars, `floor(a/b)`, binary arithmetic)
  - `GuardIndicator` (Iverson bracket `[gcd(a,b)=k]`, `[d|x]`, `[x in P]`)

#### B. Auto-Normalizer & 10 Core Tactics (`tactics.ts`)
- **Auto-Normalizer** (free, automatic after every tactic): flattens nested `ProdNode`, strips factor `1`, merges nested floors `floor(floor(N/a)/b) -> floor(N/(a*b))`, simplifies trivial upper bounds.
- **10 Core Tactics** (only applicable tactics light up for the selected AST node(s)):
  1. `extract-factor`: Move loop-invariant factor outside enclosing `SumNode`.
  2. `scale-gcd`: On nested `Range(1..N), Range(1..M)` with `gcd(i,j)=k`, substitute $i=ki', j=kj'$, rescale bounds to $\lfloor N/k\rfloor, \lfloor M/k\rfloor$, reduce guard to `gcd(i',j')=1`.
  3. `mobius-expand`: Replace `[gcd(a,b)=1]` or `eps(x)` with `Sum(d | x, mu(d))`.
  4. `euler-expand`: Replace `gcd(a,b)` or `id(x)` with `Sum(d | x, phi(d))`.
  5. `apply-identity`: Unlockable identities (`lcm(i,j) -> i*j/gcd(i,j)`, `d(i*j) -> Sum(x|i) Sum(y|j) [gcd(x,y)=1]`).
  6. `split-div-gcd`: Split `d | gcd(a,b)` into independent guards `d | a` and `d | b`, lifting `d` to `Range(1, min(N, M))`.
  7. `swap-sums`: Swap two adjacent `SumNode`s, recalculating independent bounds and preserving guards.
  8. `multiple-subst`: On `Sum(i, 1..N)` with guard `d | i`, substitute $i = d \cdot i'$ over `1..floor(N/d)` and drop guard.
  9. `merge-product`: On `Sum(a, 1..U, Sum(b, 1..floor(U/a)))`, introduce $T = a \cdot b$ to produce `Sum(T, 1..U, Sum(a | T, body[b := T/a]))`.
  10. `fold-or-collapse`: Collapse invariant/polynomial `Range(1..U)` sums into `ClosedSum` (`S0`, `S1`, `S2`, `D`), OR fold a divisor sum depending solely on $T$ into `FoldedConv(h, T)` (automatically recognizing known collapses like `id * mu = phi`).

#### C. Numerical Oracle & Dual Complexity Gauge
- **Numerical Oracle (`oracle.ts`)**: Synchronously evaluates any SPNF AST on 6 fixed sample pairs `(n, m) in [(6,8), (12,12), (15,10), (1,7), (18,21), (10,14)]` (with level-specific params like `k=2` or `k=3`). Every tactic execution verifies bit-for-bit equality against the pre-tactic AST before committing.
- **Dual Complexity Gauge (`complexity.ts`)**: Evaluates `{ precomp, query }` dynamically:
  - Example progression: `(O(1), O(NM))` -> `(O(1), O(N))` -> `(O(N), O(sqrt(N)))` (when outer sum matches divisor-block form `Precomputable(T) * ClosedExpr(floor(N/T), floor(M/T))`).
  - Win condition is purely structural + complexity-based (not hardcoded step sequence), allowing multiple valid solution paths (e.g., Level 3 supports both Euler inversion and Mobius + `T=kd`).

#### D. 6 Progressive Classic Levels (`levels.ts`)
1. **Coprime Pairs**: $\sum_{i=1}^n \sum_{j=1}^m [\gcd(i,j)=1]$ -> Target `(O(N), O(sqrt(N)))`
2. **Fixed GCD**: $\sum_{i=1}^n \sum_{j=1}^m [\gcd(i,j)=k]$ -> Target `(O(N), O(sqrt(N)))`
3. **GCD Sum (Dual-Path)**: $\sum_{i=1}^n \sum_{j=1}^m \gcd(i,j)$ -> Target `(O(N), O(sqrt(N)))`
4. **YY's GCD**: $\sum_{i=1}^n \sum_{j=1}^m [\gcd(i,j) \in \mathbb{P}]$ -> Target `(O(N log log N), O(sqrt(N)))`
5. **Crash's Digital Table**: $\sum_{i=1}^n \sum_{j=1}^m \mathrm{lcm}(i,j)$ -> Target `(O(N), O(sqrt(N)))`
6. **Divisor Count Sum (SDOI 2015)**: $\sum_{i=1}^n \sum_{j=1}^m d(ij)$ -> Target `(O(N), O(sqrt(N)))`

#### E. Scheme A Renderer: React Semantic Formula Tree (`SemanticFormula.tsx` + `AstBreadcrumb.tsx`)
- Render each AST node (`SumNode`, `ProdNode`, `Frac`, `Floor`, `PrimCall`, `GuardIndicator`) as a semantic React component with crisp Flexbox/Grid mathematical alignment.
- Use `katex.renderToString()` ONLY for leaf math symbols/operators (`\sum`, `\varphi`, `\mu`, `\gcd`, `\lfloor`, `\rfloor`, variables) to preserve publication-grade glyphs without DOM hitbox fragmentation.
- Hovering highlights strictly the innermost target node (`e.stopPropagation()`). Clicking selects the node; Shift+Click or the paired `AstBreadcrumb` bar directly below the formula allows selecting an enclosing `SumNode` or two adjacent `SumNode`s (for `swap-sums`, `scale-gcd`, `merge-product`).
- Include smooth CSS layout/highlight transitions respecting `prefers-reduced-motion: reduce`.

---

### 3.4 Arithmetic Function Inspector (`inspector`)
- **Evaluator Interface (`dsl/types.ts`)**: Define `ArithmeticFunctionSource` with `kind: 'dsl' | 'js'` so V2 can plug in a Web Worker JS runner without touching analyzer or UI code.
- **V1 Safe Math DSL (`dsl/parser.ts`)**:
  - Pure recursive-descent parser (zero `eval` / `new Function`).
  - Pointwise syntax: `n`, arithmetic (`+`, `-`, `*`, `/`, `%`, `^`), builtins (`mu(x)`, `phi(x)`, `id(x)`, `id2(x)`, `eps(x)`, `one(x)`, `d(x)`, `sigma(x)`, `gcd(a,b)`, `lcm(a,b)`), divisor sum `sum(d | n, expr)`.
  - Unambiguous Dirichlet convolution helper: `conv(f, g)` (supports nesting and builtins, e.g., `conv(mu, id)` or `conv(phi, one)`), preventing parser ambiguity between pointwise multiplication `*` and Dirichlet convolution.
  - Built-in preset pills (e.g., `phi(n)`, `d(n)`, `conv(mu, id2)`, `sum(d|n, d * mu(d))`, `n^2 + 1`).
- **Automated Diagnostics (`dsl/analyzer.ts`)**:
  1. **Multiplicativity Test** ($n \le 200$): Checks $f(1)=1$ and $f(ab)=f(a)f(b)$ for coprime $(a,b)$ (and all $(a,b)$ for completely multiplicative). On failure, returns the **lexicographically smallest counterexample pair** `(a, b)` with exact values `f(a)`, `f(b)`, `f(ab)`.
  2. **Prime-Power Signature Table**: Displays matrix of $f(p^k)$ for $p \in \{2, 3, 5, 7, 11\}$ and $k \in \{1, 2, 3, 4\}$ to aid linear sieve derivation.
  3. **Mobius Inversion & Basis Decomposition**: Computes $g = f * \mu$ and checks matches against standard basis functions.
  4. **Dujiao Sieve Pairing Probe**: Convolves $f$ (up to $N=64$) against a curated basis dictionary (`one`, `id`, `id2`, `mu`, `phi`, `eps`, `d`, `sigma`, `id * mu`, `id * phi`, etc.) and detects when $h = f * g$ matches an easy-prefix-sum target. Outputs the ready-to-use Dujiao recurrence formula via KaTeX.

---

## 4. Non-Negotiable Automated Acceptance Gates (Vibe Coding Guardrails)
A milestone is ONLY complete when ALL applicable gates pass with zero errors:
1. **Type & Build Gate**: `ASTRO_TELEMETRY_DISABLED=1 npx astro check` (0 errors, 0 warnings) AND `ASTRO_TELEMETRY_DISABLED=1 npm run build` (including Pagefind index generation).
2. **BigInt Differential Fuzzing Gate (`algorithms.test.ts`)**:
   - Deterministic seeded fuzz tests (at least 200 random cases per algorithm) comparing `exGcd`, `crt`, `exCrt`, `divisorBlocks`, and `sieve` against simple brute-force implementations on small inputs, PLUS targeted `BigInt` overflow/edge cases up to $10^{18}$.
3. **SPNF Oracle & Full-Solve Regression Gate (`spnf.test.ts`)**:
   - Every tactic has unit tests verifying numerical Oracle conservation across all 6 sample pairs.
   - All 6 shipped levels MUST have automated solution scripts executed in Vitest that start from initial AST, apply valid user tactics step-by-step, verify Oracle equality at EVERY intermediate step, and assert final `{ precomp, query }` satisfies the level's win target.
   - Level 3 MUST verify BOTH solution paths (Euler direct path AND Mobius + `T=kd` path).
4. **DSL & Analyzer Gate (`dsl.test.ts`)**:
   - Verifies parser error handling (malformed syntax, division by zero, recursion/complexity caps).
   - Verifies exact lex-min counterexample detection on non-multiplicative inputs (e.g., `n + 1`, `n^2 + 1`).
   - Verifies Dujiao probe automatically discovers `g = one` for `mu`, `g = one` for `phi`, `g = id` for `phi * id`, and `g = id2` for `mu * id2`.
5. **Embed & Theme Hygiene Gate**:
   - Every React Island renders cleanly in both `mode="full"` and `mode="compact"`, and updates Canvas/SVG styling upon `data-theme` mutation with proper cleanup of RAF/listeners/Workers.

---

## 5. Phased Execution Milestones
Do NOT attempt to implement all of V1 in a single session. Execute sequentially, running `/compact` between milestones:
- **Milestone 1 (Pure TS Math Kernel & Verification)**: Implement `src/lib/nt/` (`bigint`, `viz`, `spnf`, `dsl`) + full Vitest suites. Zero UI files yet.
- **Milestone 2 (Mobius Tactics Game UI)**: Implement `SemanticFormula.tsx`, `AstBreadcrumb.tsx`, `MobiusGame.tsx`, and `/lab/number-theory/mobius`.
- **Milestone 3 (3 Visualizers + Function Inspector UI)**: Implement `SieveLab`, `DivisorBlockLab`, `CrtLab`, `FunctionInspector`, and their Web Worker / Pitfall Inspector integrations.
- **Milestone 4 (DAG Hub, Blog Integration & MDX Embeds)**: Implement `NtDagHub`, `/lab/number-theory` routes, `src/content/lab/number-theory-suite.mdx`, and embed at least 2 `compact` NT widgets inside a sample number-theory note under `src/content/notes/`.