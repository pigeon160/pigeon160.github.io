# Project Rules: Personal Blog & Interactive Lab

## 1. Mission & Core Architecture
This is a static-first personal website combining five distinct content domains under a unified **Spatial Dispatch + Reading Isolation** architecture:
- **Homepage (Spatial Dispatch)**: A responsive 12-column **Bento Grid** serving as a curated dashboard with high-density cards, restrained micro-interactions, and one interactive "Live Toy" card.
- **Inner Pages (Reading Isolation)**: Clicking into any domain transitions to a dedicated, distraction-free layout tailored strictly to that content's reading mental model.

## 2. Tech Stack & Strict Version Constraints
- **Runtime**: Node.js >= 22.12.0.
- **Framework**: Astro (latest v6+, `output: 'static'`).
- **Styling**: Tailwind CSS v4 via `@tailwindcss/vite` + CSS Custom Properties (`src/styles/tokens.css`). Do NOT install heavy UI component libraries (no MUI, AntD, Chakra).
- **Content**: MDX (`@astrojs/mdx`), Shiki / Expressive Code (syntax highlighting, copy button, line numbers), `remark-math` + `rehype-katex` (LaTeX math).
- **Interactive Islands**: React (`@astrojs/react`) + TypeScript (`strict`). Pure static pages MUST ship 0 KB client JS. Hydrate interactive components selectively via `client:visible` or `client:idle` (use `client:load` only for above-the-fold live widgets).
- **Search & Testing**: Pagefind (static build-time full-text search), Vitest (unit tests for logic engines).

### Astro v6+ Anti-Regression Rules (CRITICAL)
- Define collections ONLY in `src/content.config.ts` (NEVER legacy `src/content/config.ts`).
- Always use explicit Content Layer loaders (`glob()` or `file()` from `astro/loaders`). NEVER use legacy `type: 'content'` or `type: 'data'`.
- Import Zod ONLY from `astro/zod` (`import { z } from 'astro/zod'`), NEVER from `astro:content` or `astro:schema`.
- Use `entry.id` and `render(entry)` from `astro:content` (NEVER legacy `entry.slug` or `entry.render()`).

## 3. Directory Structure

    src/
    ├── content.config.ts          # Zod schemas & loaders for all collections
    ├── content/
    │   ├── notes/                 # Tech docs, paper notes, algorithms (.mdx)
    │   ├── writing/               # Essays, fiction, worldbuilding & lore (.mdx)
    │   ├── garden/                # Short notes, fragments (.md/.mdx)
    │   ├── media.json             # Books, anime, films, games log (file loader)
    │   ├── projects/              # Portfolio showcase & case studies (.mdx)
    │   └── lab/                   # Puzzle & explorable metadata entries (.mdx)
    ├── layouts/
    │   ├── BaseLayout.astro       # HTML shell, theme init script, View Transitions
    │   ├── NoteLayout.astro       # 3-column: series sidebar + sans prose + sticky TOC
    │   ├── WritingLayout.astro    # Narrow centered column, serif toggle, prev/next chapter
    │   ├── GardenLayout.astro     # Filterable stream / card wall
    │   ├── ProjectLayout.astro    # Wide showcase header + deep-dive prose
    │   └── CanvasLayout.astro     # Minimal chrome, full viewport for puzzles/labs
    ├── components/
    │   ├── bento/                 # Homepage Bento Grid cards
    │   ├── common/                # Header, ThemeToggle, SearchModal (Pagefind)
    │   └── interactive/           # React Islands (each puzzle/widget in its own subfolder)
    └── styles/
        ├── tokens.css             # Semantic CSS variables (light & dark themes)
        └── global.css             # Tailwind v4 entry & typography overrides

## 4. Content Collections Contract
1. `notes` (`glob`): `title`, `description`, `pubDate`, `updatedDate?`, `tags`, `category` (`tech` | `paper` | `algorithm`), `math?` (boolean, loads KaTeX CSS on demand), `draft?`.
2. `writing` (`glob`): `title`, `description`, `pubDate`, `kind` (`essay` | `fiction` | `worldbuilding`), `series?`, `order?`, `relatedLore?` (`z.array(reference('writing')).optional()`), `draft?`.
3. `garden` (`glob`): `title?`, `pubDate`, `tags`, `mood?`, `draft?`.
4. `media` (`file` -> `src/content/media.json`): array of items with `id`, `title`, `type` (`book` | `anime` | `film` | `game`), `status` (`watching` | `completed` | `recommended`), `rating` (1-5), `date`, `note`, `cover?`.
5. `projects` (`glob`): `title`, `summary`, `stack`, `featured?`, `repoUrl?`, `demoUrl?`, `pubDate`, `cover?`.
6. `lab` (`glob`): `title`, `summary`, `kind` (`puzzle` | `explorable`), `difficulty` (1-5), `storageKey`, `relatedNote?` (`reference('notes').optional()`), `pubDate`.

## 5. Visual Design & Interaction Standards
- **Theme System**: Support Light and Dark modes driven strictly by semantic CSS variables (`--bg-canvas`, `--bg-surface`, `--border-subtle`, `--text-primary`, `--text-muted`, `--accent`). Include a tiny blocking inline `<script is:inline>` in `<head>` to prevent FOUC on reload.
- **Bento Grid Discipline**:
  - Desktop: 4 columns (`grid-cols-4`), Tablet: 2 columns, Mobile: 1 column.
  - Use asymmetric spans (`col-span-2`, `row-span-2`) for visual hierarchy.
  - Keep surfaces calm and cohesive; reserve high-contrast accent surface styling for at most 1–2 focal cards.
  - Micro-interactions: subtle `1px` translucent borders, slight elevation/translate on hover, and strictly respect `@media (prefers-reduced-motion: reduce)`.
- **Typography Isolation**:
  - Technical notes & UI: clean sans-serif + monospace for code/data.
  - Creative writing: comfortable reading measure (`60ch–68ch`), generous line-height (`1.8+`), optional serif/sans switch.

## 6. Workflow & Verification Protocol
- Before modifying more than 3 files or introducing a new dependency, present a concise plan first.
- Every task is ONLY complete when:
  1. `npx astro check` passes with 0 errors.
  2. `npm run test` (Vitest) passes with 0 failures.
  3. `npm run build` succeeds cleanly.
- For visual or layout tasks, start the dev server and verify both Desktop (`1440px`) and Mobile (`390px`) viewports in both Light and Dark modes using the browser tool, checking browser console for zero runtime errors.