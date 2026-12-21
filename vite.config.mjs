import { defineConfig } from 'vite';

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

export default defineConfig({
  root: 'ui',
  plugins: [stellateMockApi()],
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
