# Graph Report - clients-minisites-booking  (2026-12-23)

## Corpus Check
- 13 files · ~7,375 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 109 nodes · 177 edges · 10 communities
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 1 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fcf79500`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- minisites.ts
- compilerOptions
- package.json
- BookingExperience.tsx
- vercel.json
- devDependencies
- AdminPanel
- App.tsx
- AdminPanel.tsx

## God Nodes (most connected - your core abstractions)
1. `BookingExperience()` - 17 edges
2. `compilerOptions` - 16 edges
3. `AdminPanel()` - 8 edges
4. `applyRemoteConfig()` - 7 edges
5. `getSupabase()` - 6 edges
6. `react` - 5 edges
7. `MinisiteTenant` - 5 edges
8. `loadTenants()` - 5 edges
9. `generateDaySlots()` - 5 edges
10. `scripts` - 4 edges

## Surprising Connections (you probably didn't know these)
- `BookingExperience()` --calls--> `applyRemoteConfig()`  [EXTRACTED]
  src/components/BookingExperience.tsx → src/lib/minisites.ts
- `BookingExperience()` --calls--> `getSupabase()`  [EXTRACTED]
  src/components/BookingExperience.tsx → src/lib/minisites.ts
- `App()` --calls--> `loadTenants()`  [EXTRACTED]
  src/App.tsx → src/lib/minisites.ts
- `AdminPanel()` --calls--> `getSupabase()`  [EXTRACTED]
  src/components/AdminPanel.tsx → src/lib/minisites.ts
- `BookingExperience()` --calls--> `fetchBarberAvailability()`  [EXTRACTED]
  src/components/BookingExperience.tsx → src/lib/minisites.ts

## Import Cycles
- None detected.

## Communities (10 total, 0 thin omitted)

### Community 0 - "minisites.ts"
Cohesion: 0.24
Nodes (10): applyRemoteConfig(), BARBER_ADMIN_API_BASE, DEFAULT_TENANTS, normalizeSlotInterval(), normalizeTimeStr(), parseHour(), RemoteScheduleConfig, SLOT_INTERVALS (+2 more)

### Community 1 - "compilerOptions"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleDetection, moduleResolution (+9 more)

### Community 2 - "package.json"
Cohesion: 0.09
Nodes (21): dependencies, lucide-react, react, react-dom, @supabase/supabase-js, description, name, private (+13 more)

### Community 3 - "BookingExperience.tsx"
Cohesion: 0.21
Nodes (20): BookingExperience(), findNextOpenDay(), BusySlot, fetchBarberAvailability(), formatPhoneBR(), buildGoogleCalendarUrl(), buildMonthGrid(), createBrtDate() (+12 more)

### Community 4 - "vercel.json"
Cohesion: 0.29
Nodes (6): buildCommand, framework, headers, outputDirectory, rewrites, $schema

### Community 5 - "devDependencies"
Cohesion: 0.33
Nodes (6): devDependencies, @types/react, @types/react-dom, typescript, vite, @vitejs/plugin-react

### Community 8 - "AdminPanel"
Cohesion: 0.29
Nodes (4): AdminPanel(), makeDemoBookings(), makeDemoLeads(), getSupabase()

### Community 9 - "App.tsx"
Cohesion: 0.60
Nodes (4): react, App(), readRoute(), loadTenants()

### Community 10 - "AdminPanel.tsx"
Cohesion: 0.29
Nodes (6): lucide-react, STATUS_STYLE, isSupabaseConfigured, MinisiteBooking, MinisiteLead, MinisiteTenant

## Knowledge Gaps
- **48 isolated node(s):** `name`, `private`, `version`, `description`, `type` (+43 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 53 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `App.tsx` to `BookingExperience.tsx`, `package.json`, `AdminPanel.tsx`?**
  _High betweenness centrality (0.114) - this node is a cross-community bridge._
- **Why does `lucide-react` connect `AdminPanel.tsx` to `package.json`, `BookingExperience.tsx`?**
  _High betweenness centrality (0.079) - this node is a cross-community bridge._
- **Why does `devDependencies` connect `devDependencies` to `package.json`?**
  _High betweenness centrality (0.068) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _48 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.09090909090909091 - nodes in this community are weakly interconnected._