# Graph Report - clients-minisites-booking  (2026-12-22)

## Corpus Check
- 12 files · ~6,260 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 93 nodes · 142 edges · 10 communities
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
- AdminPanel.tsx
- App.tsx

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 16 edges
2. `BookingExperience()` - 12 edges
3. `AdminPanel()` - 8 edges
4. `getSupabase()` - 6 edges
5. `react` - 5 edges
6. `MinisiteTenant` - 5 edges
7. `scripts` - 4 edges
8. `App()` - 4 edges
9. `loadTenants()` - 4 edges
10. `lucide-react` - 3 edges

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

## Communities (10 total, 0 thin omitted)

### Community 0 - "minisites.ts"
Cohesion: 0.29
Nodes (7): @supabase/supabase-js, getSupabase(), isSupabaseConfigured, loadTenants(), MinisiteBooking, MinisiteLead, TenantService

### Community 1 - "compilerOptions"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleDetection, moduleResolution (+9 more)

### Community 2 - "package.json"
Cohesion: 0.12
Nodes (15): description, name, private, scripts, build, dev, preview, type (+7 more)

### Community 3 - "BookingExperience.tsx"
Cohesion: 0.32
Nodes (13): BookingExperience(), formatPhoneBR(), buildGoogleCalendarUrl(), buildMonthGrid(), downloadIcsFile(), formatLongDatePt(), generateDaySlots(), isSameDay() (+5 more)

### Community 4 - "vercel.json"
Cohesion: 0.29
Nodes (6): buildCommand, framework, headers, outputDirectory, rewrites, $schema

### Community 5 - "devDependencies"
Cohesion: 0.33
Nodes (6): devDependencies, @types/react, @types/react-dom, typescript, vite, @vitejs/plugin-react

### Community 6 - "dependencies"
Cohesion: 0.40
Nodes (5): dependencies, lucide-react, react, react-dom, @supabase/supabase-js

### Community 8 - "AdminPanel.tsx"
Cohesion: 0.28
Nodes (5): lucide-react, AdminPanel(), makeDemoBookings(), makeDemoLeads(), STATUS_STYLE

### Community 9 - "App.tsx"
Cohesion: 0.43
Nodes (5): react, App(), readRoute(), DEFAULT_TENANTS, MinisiteTenant

## Knowledge Gaps
- **45 isolated node(s):** `name`, `private`, `version`, `description`, `type` (+40 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 49 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `App.tsx` to `AdminPanel.tsx`, `package.json`, `BookingExperience.tsx`?**
  _High betweenness centrality (0.130) - this node is a cross-community bridge._
- **Why does `lucide-react` connect `AdminPanel.tsx` to `package.json`, `BookingExperience.tsx`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **Why does `devDependencies` connect `devDependencies` to `package.json`?**
  _High betweenness centrality (0.075) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _45 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._