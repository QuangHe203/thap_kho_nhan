# Two-player camera alignment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Render every active player's lane through one full-canvas camera with a shared vertical view.

**Architecture:** Keep per-player boards and their horizontal placement, but stop creating lane cameras. Configure the main camera once per frame to cover the canvas and follow the tallest tower; pass that shared height to each board and keep viewport-local previews and finish-line spans aligned to their lanes.

**Tech Stack:** TypeScript, Phaser 3, Vitest.

**Spec:** `docs/superpowers/specs/2027-01-01-two-player-camera-alignment-design.md`

## Global Constraints

- Keep the existing side-by-side board layout, player controls, and lobby camera behavior.
- Align scenery, water, and finish-line height across all player lanes.
- Keep existing lane placement and scale behavior; configure the match camera once per frame rather than once per board.
- Use the tallest active tower as the shared vertical tracking target.
- Camera shake affects the whole match; the lower tower may appear lower in the shared view.

## Review Focus

- Unequal tower heights: shared camera follows the taller tower — test that target selection uses the maximum.
- No active boards: lobby camera remains visible and the shared height resets — test the empty-height target.
- Different player counts: lane bounds and previews remain correctly positioned — retain/extend viewport tiling tests.
- Responsive canvas width: shared camera still covers the full canvas — verify camera setup uses the current scale dimensions.
- Match transitions: lane cameras are not retained across waiting/match transitions — verify scene lifecycle removes prior behavior.

---

### Task 1: Use one match camera for all boards

**Files:**
- Modify: `src/game/GameScene.ts`
- Modify: `src/game/render/board.ts`
- Modify: `src/game/render/camera.ts`
- Test: `tests/game/render/camera.test.ts`

**Interfaces:**
- `targetMatchCameraHeight(heights: readonly number[]): number` returns the maximum non-negative height, or `0` for an empty list.
- `Board.draw` receives the shared camera height as an argument instead of maintaining an independent camera height.

- [ ] **Step 1: Write failing camera target tests**

Add a test for `targetMatchCameraHeight([4, 12]) === 12` and `targetMatchCameraHeight([]) === 0`.

- [ ] **Step 2: Run the focused test and verify it fails**

Run: `npm test -- tests/game/render/camera.test.ts`
Expected: FAIL because `targetMatchCameraHeight` is not implemented.

- [ ] **Step 3: Implement shared camera configuration**

Implement `targetMatchCameraHeight` in `src/game/render/camera.ts`. In `GameScene`, retain one damped shared height, configure `cameras.main` to the full current canvas and shared vertical scroll once per frame, and stop creating per-lane cameras. Pass the shared height to each `Board`; keep lane viewport calculations only for per-player finish-line spans and preview placement. Preserve camera visibility when no match boards exist.

- [ ] **Step 4: Verify the full implementation**

Run: `npm test -- tests/game/render/camera.test.ts`, `npm run typecheck`, and `npm run build`.
Expected: all tests, TypeScript checks, and production build pass.
