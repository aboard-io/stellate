import { defineConfig } from 'vite';
import { serveBuilder } from './tools/targets/builder.mjs';
import { keeper } from './tools/feedback/store.mjs';

/** @returns {import('vite').Plugin} */
function stellateMockApi() {
  return {
    name: 'stellate-mock-api',
    configureServer(server) {
      server.middlewares.use('/api/local-samples/cds', (_req, res) => {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ cds: [] }));
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/local-samples/cds', (_req, res) => {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ cds: [] }));
      });
    },
  };
}

/** the map of the system (atlas.html) asks here for its chunks */
/** @type {import('vite').Plugin} */
const systemMap = { name: 'stellate-atlas', async configureServer(server) { const { atlas } = await import('./tools/atlas/server.mjs'); server.middlewares.use((q, r, next) => /^\/atlas\//.test(q.url || "") ? atlas(q, r) : next()); } };

/** comments on the page are kept in a folder of this machine (docs/FEEDBACK.md) */
/** @param {import('vite').ViteDevServer | import('vite').PreviewServer} server */
function keepComments(server) {
  const feedback = keeper({ root: import.meta.dirname });
  server.middlewares.use(async (q, r, next) => { if (!serveBuilder(q, r) && !await feedback(q, r)) next(); });
}
const comments = { name: 'stellate-feedback', configureServer: keepComments, configurePreviewServer: keepComments };

export default defineConfig({
  root: 'ui',
  plugins: [stellateMockApi(), systemMap, comments],
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
      'Cross-Origin-Resource-Policy': 'same-origin',
    },
  },
  preview: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
      'Cross-Origin-Resource-Policy': 'same-origin',
    },
  },
});
