import type { Server } from 'node:http';
import { defineConfig, type Plugin, type PreviewServer, type ViteDevServer } from 'vite';
import { attachGameServer } from './server/gameServer';

/** Runs the room's WebSocket server on Vite's own HTTP server, so `npm run dev` and `npm run preview` need nothing else. */
function gameServer(): Plugin {
  const attach = ({ httpServer }: ViteDevServer | PreviewServer) => {
    if (!httpServer || process.env.VITEST) {return;}
    const server = attachGameServer(httpServer as Server);
    httpServer.on('close', () => server.close());
  };
  return { name: 'tower-rush-room', configureServer: attach, configurePreviewServer: attach };
}

export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 2000 }, plugins: [gameServer()] });
