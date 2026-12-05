import path from 'path';
import type { IncomingMessage, ServerResponse } from 'http';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';

/**
 * Dev-only: serves the AI Care Planner server routes (`/api/*`) from the Vite
 * dev server so they can be exercised locally. In production the same
 * handlers run as Vercel Functions (see `api/`). Server-only env vars such as
 * OPENAI_API_KEY are passed to the handler only — never to the client bundle.
 */
const API_ROUTES: Record<string, { module: string; handler: string }> = {
  '/api/generate-care-plan': {
    module: '/src/features/ai-care-planner/server/generateCarePlan.ts',
    handler: 'handleGenerateCarePlan',
  },
  '/api/activate-care-plan': {
    module: '/src/features/ai-care-planner/server/activateCarePlan.ts',
    handler: 'handleActivateCarePlan',
  },
};

function devApiRoutes(mode: string): Plugin {
  return {
    name: 'pawly-dev-api-routes',
    apply: 'serve',
    configureServer(server: ViteDevServer) {
      const env = loadEnv(mode, server.config.envDir ?? process.cwd(), '');
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const route = API_ROUTES[(req.url ?? '').split('?')[0]];
        if (!route) return next();
        try {
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(chunk as Buffer);
          const headers = new Headers();
          for (const [key, value] of Object.entries(req.headers)) {
            if (typeof value === 'string') headers.set(key, value);
          }
          const request = new Request(`http://localhost${req.url}`, {
            method: req.method,
            headers,
            body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
          });
          const mod = await server.ssrLoadModule(route.module);
          const response: Response = await mod[route.handler](request, env);
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(await response.text());
        } catch (error) {
          console.error('[dev-api] handler crashed', error instanceof Error ? error.name : 'unknown');
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: { code: 'internal_error', message: 'Something went wrong. Please try again.' } }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), devApiRoutes(mode)],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
}));
