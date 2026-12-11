import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { triageDevPlugin } from './server/viteTriagePlugin.ts';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const forceDemo =
    process.env.VITE_FORCE_DEMO === 'true' || env.VITE_FORCE_DEMO === 'true';

  // Forced demo mode must be deterministic: Playwright and the zero-key demo
  // expect the offline draft even when the developer has a local Gemini key.
  if (forceDemo) {
    process.env.GEMINI_API_KEY = '';
    process.env.GEMINI_MODEL = '';
  } else {
    // Make server-side keys available to the local /api/triage middleware.
    if (env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY) {
      process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
    }
    if (env.GEMINI_MODEL && !process.env.GEMINI_MODEL) {
      process.env.GEMINI_MODEL = env.GEMINI_MODEL;
    }
  }

  return {
    plugins: [react(), tailwindcss(), triageDevPlugin()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
    },
    preview: {
      port: 4173,
    },
  };
});
