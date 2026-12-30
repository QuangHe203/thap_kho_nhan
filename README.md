# Tower Rush
Multiplayer tower race for up to 4 players in one shared room. Stack tetrominoes to 15 block units and keep the tower calm for 3 seconds to win. Losing 3 pieces knocks you out.

## Run
Needs Node.js 18+ (20+ recommended).

    npm install
    npm run dev        # client + room server in one process; open the printed URL in up to 4 tabs
    npm run typecheck  # client and server
    npm test
    npm run build
    npm start          # production: serves dist/ and the room on PORT (default 8787)

## Controls
A/Left, D/Right move. W/Up rotate. Space release. Q casts tree magic. There is no pause in a shared match.

## Multiplayer rules
- One room that always exists, with 4 slots. Each browser tab is a player (no login). Its `playerId` and secret token live in `sessionStorage`, so a refresh keeps the player and closing the tab ends the session. A fifth tab is turned away.
- Duplicated tab: it arrives with a copy of the original's session. The server pings the socket holding that session. If it answers, the new tab becomes a new player. If not (refresh, dropped network), the new tab takes the session back.
- Players are `NOT_READY`, `READY`, `PLAYING`, `ELIMINATED` or `DISCONNECTED`. The room is `WAITING`, `PLAYING` or `FINISHED`.
- A match starts when every player in the room is ready, even a single one. A disconnected player holds the start up until they come back or their slot is freed, 60 s after they left. "Leave room" frees a slot at once.
- One tower per player, created when the match starts, in slot order and centred in the lanes. All towers get the same piece sequence. A player who joins during a match keeps a slot as `NOT_READY`, sees the match and plays in the next one.
- Losing connection or refreshing during a match eliminates the player at once. Their tower freezes and the match goes on.
- The first tower to hold the goal line for 3 s wins. If every tower is out first, the match ends with no winner. After a match everyone is `NOT_READY`. The result stays on screen for 6 s, then the room is back to waiting.

## Layout
- `server/`: authoritative room, run with Node
  - `room.ts`: players, statuses, start and end of a match, slot timeout. Pure: no sockets.
  - `tower.ts`: one player's `Simulation`, fed with their commands and turned into a `TowerFrame`
  - `gameServer.ts`: WebSocket on `/ws`, sessions, duplicated-tab check, heartbeat, fixed 60 Hz loop. Frames go out at 30 Hz.
  - `main.ts`: production HTTP server. In dev, `vite.config.ts` attaches the same server to Vite.
- `net/protocol.ts`: every message and room constant, shared by client and server
- `net/RoomClient.ts`: the tab's socket, session and reconnects; `net/MatchFeed.ts`: turns frames into drawable towers, easing between frames
- `main.ts`: composition root, the only place that picks concrete implementations
- `game/core/`: rules with no Phaser, DOM or physics engine
  - `simulation.ts`: one game; `states.ts`: Ready, Playing, Paused, Ended
  - `commands.ts`, `activePiece.ts`: command table and active piece movement
  - `rules.ts`: loss, settling, height and win; `randomizer.ts`: 7-bag
  - `treeMagic.ts`: Q charges and vine binding
  - `pose.ts`: a piece's position, angle and cells, read from its outlines and rebuilt from them. It is how pieces travel over the network.
- `game/physics/`: `PhysicsWorld` interface and its Matter.js implementation
- `game/events.ts`: typed event bus
- `game/GameScene.ts`: sends this tab's commands and draws one `Board` per tower; `game/render/`: drawing (`vines.ts` for tree magic)
  - `lanes.ts`: the 1280x720 screen is split into 4 lanes. Each board (house, pieces, mage) is drawn in world coordinates and scaled to fill its lane. With fewer than 4 towers they stay centred. The view never zooms or scrolls.
- `game/InputController.ts`: keys to commands
- `ui/ui.ts`: one HUD per lane and clicks; `ui/screens.ts`: lobby, result and connection screens
- `game/config.ts`: all tuning values

To add a command, extend `Command` and add an entry to `COMMANDS` (and to `KEYS` for a key). The server accepts any command in `COMMANDS`.

## Tree magic
Q gives vines to the piece in hand and the next pieces, 3 in total. Pressing Q again resets the count to 3. Once a piece with tree magic and a piece it touches have both landed (come to rest), the two become one rigid body. Touching while still falling or bouncing does not bind. Vines spread to the touched piece, but that piece does not start new bonds. Bound pieces never separate. They still fall and tip together. Vines do not bind to the platform. Each piece of a bound cluster that falls off costs a life.

## Physics
Matter.js is used only in `game/physics/MatterWorld.ts`, stepped at a fixed 60 Hz. Each piece is one compound body of four square parts, so L, T, S and Z have true outlines. The active piece is not in the world until released. A piece settles after low linear and angular speed for 0.5 s, or after a 6 s timeout. Pieces bound by vines share one compound body; merging keeps every square's position and angle and conserves momentum. Fall speed is capped to avoid tunnelling. Solver overlap is small but not zero.

## Known limitations
- Compound parts can occasionally catch on internal edges.
- No sound, touch controls or saved scores. Only level 1.
- Not deterministic across machines; the server's physics is the only truth.
- Every frame carries the full state of every tower, about 10 KB at 30 Hz with full towers. That is fine on a LAN or localhost; a delta encoding would be needed over the internet.
- Input goes through the server, so moves show up one round trip late.
- The room lives in memory. Restarting the server empties it, and tabs then rejoin as new players.

## Next steps
Level progression, sound, touch controls, a landing preview, player names, delta-encoded frames and client-side prediction for the piece in hand.
