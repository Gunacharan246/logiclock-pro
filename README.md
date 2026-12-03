# LogicLock Pro

**Explainable Password Security Verification System Using Propositional Logic and Resolution**

LogicLock Pro is a client-side cybersecurity web application built for academic demonstration and practical learning. Unlike black-box password meters that output an opaque number without formal justification, LogicLock Pro maps password properties to atomic propositions, evaluates a formal propositional security policy, generates dynamic truth tables, converts formulas into Conjunctive Normal Form (CNF), and derives step-by-step **propositional resolution refutation proofs** explaining *why* a password passes or fails.

---

## Key Features

- **100% Local & Privacy-First Execution:** Runs purely in browser RAM with HTML5, CSS3, and ES6+ JavaScript. Zero backend servers, zero databases, zero external APIs, zero network requests, and zero browser storage (`localStorage`/`sessionStorage`/cookies) or console logging of passwords.
- **Dashboard:** Displays total security conditions (`7` propositions), live session analysis status, logical verification state, heuristic complexity score, and quick feature shortcuts without synthetic user metrics.
- **Password Analyzer:** Real-time local inspection of length, uppercase, lowercase, digits, special characters, consecutive/block repetition, sequential patterns, keyboard walks, and common weak dictionary terms, with a transparent `0–100` scoring formula explicitly distinguished from formal logical verification.
- **Propositional Logic Engine:** Real recursive-descent AST parser and evaluator supporting `AND`, `OR`, `NOT`, `IMPLIES`, and `BICONDITIONAL`, dynamic `2ⁿ` truth table generation with row filtering and pagination, failure diagnostics, and a live SVG logic gate flow diagram.
- **CNF Converter & Resolution Engine:** Genuine propositional CNF pipeline (biconditional elimination, implication elimination, De Morgan's laws / NNF, OR-over-AND distribution, duplicate/tautology pruning) and unit-preference propositional resolution refutation prover (`KB ∧ ¬Goal ⊢ □`) with subsumption pruning and minimal proof-path extraction.
- **Logic Playground:** Interactive `TRUE`/`FALSE` toggles for `L, U, D, N, S, P, R` that recalculate policy evaluation, sub-expression trace, truth-table row highlight, SVG gate diagram, and resolution proof in real time.
- **Password Comparison:** Side-by-side local benchmarking of two sample passwords across heuristic scores, character classes, proposition matrices, and tailored recommendations.
- **Educational Center & About Project:** Interactive CNF and Modus Ponens resolution demos alongside clear explanations of propositional logic fundamentals.

---

## System Architecture

```text
logiclock-pro/
├── index.html               # Single-page responsive shell & 8 application views
├── manifest.json            # Web app manifest (relative paths)
├── LICENSE                  # MIT License
├── README.md                # Documentation, deployment, and demo guide
├── .gitignore
├── css/
│   ├── style.css            # Deep-navy cybersecurity design tokens & base UI
│   ├── dashboard.css        # Gauges, logic diagrams, proof traces & cards
│   └── responsive.css       # Mobile-first breakpoints (phone, tablet, desktop)
├── js/
│   ├── icons.js             # Inline Lucide-style SVG icons (zero CDN dependency)
│   ├── propositionalLogic.js# Tokenizer, recursive-descent AST parser & evaluator
│   ├── truthTable.js        # Dynamic 2^n truth table generator & classifier
│   ├── cnfConverter.js      # AST-to-CNF transformer & clause normalizer
│   ├── resolutionEngine.js  # Propositional resolution refutation prover
│   ├── passwordAnalyzer.js  # In-memory password diagnostics & transparent scorer
│   ├── charts.js            # Responsive HTML5 Canvas gauges/charts & SVG flow diagram
│   ├── uiHelpers.js         # Safe HTML escaping & shared proof/proposition renderers
│   ├── playground.js        # Interactive L–R proposition toggle controller
│   ├── comparison.js        # Side-by-side local password comparison controller
│   └── app.js               # Navigation, dashboard, analyzer, logic & edu controllers
├── tests/
│   ├── logic.test.js        # Unit tests for analyzer, logic parser & truth tables
│   └── resolution.test.js   # Unit tests for CNF conversion & resolution refutation
└── assets/
    └── icons/
        └── logo.svg         # LogicLock Pro vector emblem
```

---

## Propositional Logic Engine

LogicLock Pro defines seven observable propositions derived deterministically from an input password:

| Symbol | Proposition | Required for `SECURE` |
| :--- | :--- | :--- |
| `L` | Password length `>= 12` characters | `TRUE` |
| `U` | At least one uppercase letter (`A–Z`) | `TRUE` |
| `D` | At least one lowercase letter (`a–z`) | `TRUE` |
| `N` | At least one numeric digit (`0–9`) | `TRUE` |
| `S` | At least one special / symbol character | `TRUE` |
| `P` | Predictable pattern detected (sequences, keyboard walks, weak words) | `FALSE` (`¬P`) |
| `R` | Excessive repetition detected (3+ identical chars, repeated blocks, low diversity) | `FALSE` (`¬R`) |

The formal security policy is expressed as:

```text
SECURE ↔ (L ∧ U ∧ D ∧ N ∧ S ∧ ¬P ∧ ¬R)
```

- **Heuristic Score (`0–100`):** Measures relative complexity (`Length + Class Diversity + Variety Bonus - Pattern/Repetition Penalties`).
- **Formal Logical Verification (`SECURE`):** Strictly boolean (`TRUE` or `FALSE`) — all 7 propositions must satisfy the policy simultaneously.

---

## CNF Conversion & Resolution Algorithm

1. **CNF Conversion (`js/cnfConverter.js`)**
   - Eliminates biconditionals: `A ↔ B` becomes `(A → B) ∧ (B → A)`
   - Eliminates implications: `A → B` becomes `¬A ∨ B`
   - Pushes negations inward (Negation Normal Form) using double negation (`¬¬A ≡ A`) and De Morgan's Laws (`¬(A ∧ B) ≡ ¬A ∨ ¬B`, `¬(A ∨ B) ≡ ¬A ∧ ¬B`)
   - Distributes `∨` over `∧` (`A ∨ (B ∧ C) ≡ (A ∨ B) ∧ (A ∨ C)`)
   - Extracts clauses as canonical sets of literals, deduplicating literals and removing tautological clauses (`X ∨ ¬X`).

2. **Resolution Refutation (`js/resolutionEngine.js`)**
   - Combines Knowledge Base (`KB`) clauses with the negated goal `¬(Goal)` clauses (`KB ∧ ¬SECURE`).
   - Selects unresolved clause pairs sharing complementary literals (`X` and `¬X`) using unit-preference shortest-clause ordering.
   - Computes resolvent `(C1 \ {X}) ∪ (C2 \ {¬X})`, deduplicates literals, prunes tautologies, duplicates, and subsumed clauses.
   - Stops immediately with **`UNSATISFIABLE` (Goal Entailed)** if the empty clause `□` is derived, and reconstructs the minimal proof path back from `□`.
   - Stops with **`SATISFIABLE` (Goal Not Entailed)** if all complementary pairs saturate without deriving `□`. When a password fails `SECURE`, LogicLock Pro also proves `KB ⊨ ¬SECURE` (`KB ∧ SECURE ⊢ □`) to pinpoint the violated condition.

---

## Local Usage & Testing

No build step or server is strictly required — you can open `index.html` directly in any modern browser, or serve locally:

```bash
# Option 1: Serve locally with Node or Python
npx serve .
# or
python -m http.server 8080
```

### Automated Unit Tests (Node.js)

```bash
node tests/logic.test.js
node tests/resolution.test.js
```

Observed suite results:
- `tests/logic.test.js`: **12 passed, 0 failed** (covering empty, short, lowercase-only, mixed-case, digits, specials, repetition, predictable patterns, strong samples, policy boundary cases, all 5 operators, and truth-table classifications).
- `tests/resolution.test.js`: **7 passed, 0 failed** (covering implication/biconditional elimination, De Morgan's laws, OR-over-AND distribution, tautology pruning, satisfiable saturation, unsatisfiable Modus Ponens chain, valid password `KB ∧ ¬SECURE ⊢ □`, and invalid password `KB ∧ SECURE ⊢ □`).

---

## Deployment Instructions

### GitHub Pages (Primary)
1. Push the contents of `logiclock-pro/` to a GitHub repository named `logiclock-pro` (ensuring `index.html` is at the repository root).
2. Open **Repository Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**, pick `main` and `/ (root)`, then click **Save**.
4. Your site will be published at `https://<your-username>.github.io/logiclock-pro/`.

### Netlify
- Drag and drop the `logiclock-pro/` folder into Netlify Drop, or connect the GitHub repository with **Build command:** *(empty)* and **Publish directory:** `.`.

### Vercel
- Import the repository in Vercel with **Framework Preset:** `Other`, **Build Command:** *(none)*, and **Output Directory:** `.`.

---

## Screenshots & UI Preview

After launching `index.html` (or deploying to GitHub Pages), capture and place screenshots of these key views here for project submission:
- `Dashboard` — Security overview KPIs, policy axiom, and quick module cards
- `Password Analyzer` — Radial score gauge, transparent breakdown chart, and `L–R` indicators
- `Logic Engine` — Live SVG gate flow diagram and `2⁷ = 128` row truth table
- `Resolution Proof` — CNF steps, minimal refutation proof tree to `□`, and full trace table
- `Mobile View` — Responsive drawer navigation and stacked cards at `375px` width

---

## Academic Demonstration Guide

1. **Start on Dashboard:** Explain the project objective — replacing opaque password meters with formal explainable verification.
2. **Demo Weak vs. Strong in Password Analyzer:** Click **`Weak (pass123)`** (`P=TRUE`, `L=FALSE`, `SECURE=FALSE`), then **`Missing Special`** (shows how a high heuristic score can still fail formal `SECURE`), then **`Strong Valid Sample`** (`SECURE=TRUE`). Click **Reset & Clear** to demonstrate memory wiping.
3. **Inspect Logic Engine:** Switch to **Logic Engine** to display the live SVG gate diagram (`¬P` and `¬R` inverters feeding the 7-input `AND` gate) and filter the 128-row truth table to **TRUE Rows** (showing only 1 of 128 combinations satisfies `SECURE`).
4. **Show Resolution Refutation:** Open **Resolution Proof** to walk through the CNF clauses and minimal proof path deriving `□`. Switch to **Custom Knowledge Base Prover** and run both an **Unsat** and **Sat** preset.
5. **Interactive Q&A in Logic Playground:** Toggle `P` or `L` live to show real-time re-computation of truth table row and resolution trace.

---

## Privacy & Limitations

- LogicLock Pro performs **structural and local pattern verification only**.
- It does **not** connect to online leaked-credential databases (such as Have I Been Pwned), so it cannot detect whether a strong password has been exposed elsewhere or guarantee absolute security against targeted attacks.

## License

Licensed under the [MIT License](./LICENSE).
