# Two-player camera alignment

## Intent

Remove the visible horizontal seam between players by rendering an active match through one full-canvas camera with a shared vertical view.

## Goals and non-goals

- Keep the existing side-by-side board layout, player controls, and lobby camera behavior.
- Align scenery, water, and finish-line height across all player lanes.
- Do not redesign board sizing or multiplayer rules.

## Approaches

- **One full-canvas camera (chosen):** one camera owns the match view and scroll, eliminating separate camera transforms at lane boundaries. This requires centralizing viewport/scroll setup and keeping lane-specific screen elements positioned correctly. Camera shake will affect the whole match.
- **Keep lane cameras and synchronize their vertical scroll:** smaller change and preserves per-player camera effects, but continues to render the world through separate viewports.

## Constraints and implementation

The canvas width is responsive while its height stays fixed. Keep existing lane placement and scale behavior; configure the match camera once per frame rather than once per board. Use the tallest active tower as the shared vertical tracking target so the camera does not cut off the leading player.

## Risks

A single camera makes camera shake global, including shakes that were previously local to one player's lane. The lower tower may appear lower in the shared view when tower heights differ.

## Validation

Add focused coverage for the shared camera/layout calculations and run the render tests, typecheck, and build.
