# InfraBinder Architecture Guide

InfraBinder is a local-first React application. The architecture is intentionally split by app orchestration, feature surfaces, shared UI, domain logic and shared contracts.

## Current Layers

- `src/App.tsx`
  - Composition root only.
  - Calls `useInfraBinderAppState`.
  - Builds feature action objects.
  - Wires `AppShell`, `AppViewRouter`, global dialogs, quick capture and the editor modal.
- `src/app/`
  - App shell, navigation, view routing, app state and app-level system actions.
  - App code may import feature views/actions because it composes the product.
  - Global overlays belong in `src/app/AppOverlays.tsx`.
- `src/features/`
  - Feature views and feature-specific action builders.
  - Feature code should stay prop-driven and should not import from `src/app`.
  - Feature-to-feature imports should be avoided, except intentionally shared code under `src/features/shared`.
- `src/components/`
  - Shared UI primitives that are not feature-specific.
  - Components must not import feature internals or app orchestration.
- `src/lib/`
  - Domain helpers, data normalization, import/export, quality calculations and repository logic.
  - Lib code must stay UI-free and must not import app, components or feature modules.
- `src/types/`
  - Shared data and view/action contracts.
  - Shared contracts used across app, features and components belong here.
  - Data-shape contracts such as `InfraData`, `LocalFirstData` and `EntityCollection` live in `src/types/dataContracts.ts`.

## Adding a New View

1. Add the feature view under `src/features/<feature>/`.
2. Keep it prop-driven.
3. Put domain calculations in `src/lib/` when they are reusable or testable.
4. Put feature-specific UI helpers next to the feature.
5. Add the route/view entry to `src/app/appTypes.ts`, `src/app/navigation.ts` and `src/app/AppViewRouter.tsx`.
6. Do not add business logic back into `src/App.tsx`.

## Adding Actions

- Feature-specific mutations belong in `src/features/<feature>/<feature>Actions.ts`.
- App-level system workflows, such as sample restore or import execution, belong in `src/app/systemActions.ts`.
- Action builders should receive dependencies explicitly:
  - current state
  - persistence function
  - confirm function if needed
  - status helper if needed
- Destructive actions must use app-owned confirm dialogs.
- Workspace-scoped actions must preserve active workspace isolation.

## Shared UI Rules

- Use `src/components/panels` for reusable page/panel primitives.
- Use `src/components/objectDetail` for object-detail layout primitives.
- Use `src/components/forms` for shared form controls.
- Keep feature-specific presentational helpers next to the feature until at least two product surfaces need them.
- Shared panel components should stay generic: no repository calls, workspace mutation logic or feature-specific data shaping.
- Do not import feature modules from shared components.
- If a shared component needs a cross-layer callback contract, put the type in `src/types/`.

## Domain Logic Rules

- Business/domain helpers belong in `src/lib/`.
- Tests for domain helpers should live beside them as `*.test.ts`.
- `src/lib/` must not depend on React, feature views or app orchestration.
- Workspace isolation and relation sanitizing should be implemented or validated in `src/lib/` whenever possible.
- `src/lib/repository.ts` owns persistence orchestration, seed normalization and storage writes.
- Domain helpers must not import `src/lib/repository.ts` only to access data-shape types. Use `src/types/dataContracts.ts` instead.
- `src/lib/workspace.ts`, `src/lib/network.ts`, `src/lib/vendors.ts`, `src/lib/capture.ts`, `src/lib/attachments.ts` and `src/lib/tags.ts` should stay acyclic. Shared contracts should move downward to `src/types` rather than sideways between domain files.
- Large domain areas may expose a small compatibility facade, for example `workspace.ts`, `network.ts` or `documentationPacks.ts`.
- Runtime code should import focused modules directly, such as `workspaceSelectors`, `networkReports`, `networkValidation`, `documentationPackBuilder` or `documentationPackTypes`.
- Facades are acceptable for test compatibility and stable public import surfaces, but avoid adding new runtime imports through them because broad re-exports make bundle ownership harder to reason about.
- New domain-helper files should follow the existing boundary pattern:
  - `*Types.ts` for shared helper-local contracts
  - `*Validation.ts` or `*Relations.ts` for guardrails and workspace scoping
  - `*Drafts.ts` for object construction helpers
  - `*Actions.ts` or `*Apply.ts` for pure mutation/application helpers
  - a short facade only when existing imports need a stable compatibility surface
- Keep repository concerns separated:
  - `repositoryStore.ts` owns IndexedDB/localStorage persistence orchestration
  - `repositorySeed.ts` owns seed/sample data creation
  - `repositoryEntityDefaults.ts` owns imported/default field normalization
  - `repositoryRelations.ts` owns relation sanitizing
  - `repositoryQuality.ts` owns quality/missing-field derivation

## Workspace Isolation

Every workspace-scoped feature must:

- filter active objects by `workspaceId`
- reject or sanitize cross-workspace relations
- keep imports/exports scoped when the UI says they are scoped
- avoid showing archived items in active lists unless the view explicitly supports archived records
- cover isolation in tests or browser QA when adding new behavior

## App.tsx Rules

Do not add these back into `src/App.tsx`:

- feature view markup
- object-detail markup
- form implementation
- domain calculations
- import/export parsing logic
- CRUD implementation details
- workspace relation sanitizing

`src/App.tsx` may contain:

- top-level state for open overlays
- action builder construction
- shell/router/modal wiring
- global confirm wiring

Overlay rendering should stay in `src/app/AppOverlays.tsx`. Keep `src/App.tsx` focused on passing overlay state and action objects into that component.

## AppViewRouter Rules

`src/app/AppViewRouter.tsx` is the single view composition switch.

- It may import feature views.
- It should receive grouped action objects, not dozens of individual callbacks.
- It should not own persistence, repository writes, import execution or domain calculations.
- Split it only if it grows into multiple unrelated routing sections again.

## Boundary Check

Run:

```bash
npm run check:architecture
```

The script reads the source with the TypeScript parser and fails on forbidden layer imports. Side-effect imports, re-exports, type imports and dynamic `import()` count as well; a dynamic import needs a literal path.

- `src/lib` importing app/components/features
- shared components importing app/features
- shared types importing app/components/features
- features importing app
- feature modules importing other feature internals directly

The script fails on circular imports. A lazy `import()` may point back, because it runs after both modules are loaded. Keep the import graph acyclic; if a cycle appears, move shared types or pure helpers into `src/types` or a lower-level `src/lib/core` helper before adding exceptions.

## Required Verification

Before merging or deploying architecture changes, run:

```bash
npm run verify
git diff --check
```

`verify` includes the architecture check, the secret scan and the browser QA. For UI-moving changes, keep `qa:all` green.
