# Graph Report - clients-minisites-booking  (2026-12-22)

## Corpus Check
- 13 files · ~6,710 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 98 nodes · 150 edges · 11 communities
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 1 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `dfa6d476`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- minisites.ts
- compilerOptions
- package.json
- BookingExperience.tsx
- vercel.json
- devDependencies
- dependencies
- AdminPanel
- App.tsx
- AdminPanel.tsx

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 16 edges
2. `BookingExperience()` - 12 edges
3. `AdminPanel()` - 8 edges
4. `getSupabase()` - 6 edges
5. `loadTenants()` - 6 edges
6. `react` - 5 edges
7. `MinisiteTenant` - 5 edges
8. `scripts` - 4 edges
9. `App()` - 4 edges
10. `generateDaySlots()` - 4 edges

## Surprising Connections (you probably didn't know these)
- `App()` --calls--> `loadTenants()`  [EXTRACTED]
  src/App.tsx → src/lib/minisites.ts
- `AdminPanel()` --calls--> `getSupabase()`  [EXTRACTED]
  src/components/AdminPanel.tsx → src/lib/minisites.ts
- `BookingExperience()` --calls--> `getSupabase()`  [EXTRACTED]
  src/components/BookingExperience.tsx → src/lib/minisites.ts
- `BookingExperience()` --calls--> `formatPhoneBR()`  [EXTRACTED]
  src/components/BookingExperience.tsx → src/lib/minisites.ts
- `BookingExperience()` --calls--> `buildGoogleCalendarUrl()`  [EXTRACTED]
  src/components/BookingExperience.tsx → src/utils/calendar.ts

## Import Cycles
- None detected.

## Communities (11 total, 0 thin omitted)

### Community 0 - "minisites.ts"
Cohesion: 0.27
Nodes (9): DEFAULT_TENANTS, getSupabase(), loadTenants(), MinisiteBooking, normalizeSlotInterval(), normalizeTimeStr(), SLOT_INTERVALS, SlotInterval (+1 more)

### Community 1 - "compilerOptions"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleDetection, moduleResolution (+9 more)

### Community 2 - "package.json"
Cohesion: 0.11
Nodes (17): description, name, private, scripts, build, dev, preview, type (+9 more)

### Community 3 - "BookingExperience.tsx"
Cohesion: 0.30
Nodes (14): BookingExperience(), formatPhoneBR(), buildGoogleCalendarUrl(), buildMonthGrid(), downloadIcsFile(), formatLongDatePt(), generateDaySlots(), isSameDay() (+6 more)

### Community 4 - "vercel.json"
Cohesion: 0.29
Nodes (6): buildCommand, framework, headers, outputDirectory, rewrites, $schema

### Community 5 - "devDependencies"
Cohesion: 0.33
Nodes (6): devDependencies, @types/react, @types/react-dom, typescript, vite, @vitejs/plugin-react

### Community 6 - "dependencies"
Cohesion: 0.40
Nodes (5): dependencies, lucide-react, react, react-dom, @supabase/supabase-js

### Community 8 - "AdminPanel"
Cohesion: 0.33
Nodes (3): AdminPanel(), makeDemoBookings(), makeDemoLeads()

### Community 9 - "App.tsx"
Cohesion: 0.70
Nodes (3): react, App(), readRoute()

### Community 10 - "AdminPanel.tsx"
Cohesion: 0.40
Nodes (4): STATUS_STYLE, isSupabaseConfigured, MinisiteLead, MinisiteTenant

## Knowledge Gaps
- **47 isolated node(s):** `name`, `private`, `version`, `description`, `type` (+42 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 51 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `App.tsx` to `BookingExperience.tsx`, `package.json`, `AdminPanel.tsx`?**
  _High betweenness centrality (0.119) - this node is a cross-community bridge._
- **Why does `lucide-react` connect `package.json` to `AdminPanel.tsx`, `BookingExperience.tsx`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **Why does `devDependencies` connect `devDependencies` to `package.json`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _47 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._