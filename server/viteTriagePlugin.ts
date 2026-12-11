import type { IncomingMessage } from 'node:http';
import type { Plugin } from 'vite';
import { handleTriage } from './triageHandler.ts';

const MAX_BODY_BYTES = 6_500_000;

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];

    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Request body is too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Request body must be valid JSON.'));
      }
    });

    req.on('error', reject);
  });
}

/**
 * Runs the exact same triage handler as the Vercel function, but inside the
 * Vite dev server. `npm run dev` therefore exercises the real server path.
 */
export function triageDevPlugin(): Plugin {
  return {
    name: 'civicsnap-triage-dev',
    configureServer(server) {
      server.middlewares.use('/api/triage', (req, res, next) => {
        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }
        if (req.method !== 'POST') {
          next();
          return;
        }

        void (async () => {
          try {
            const body = await readJsonBody(req);
            const result = await handleTriage({
              ip: req.socket.remoteAddress ?? 'local-dev',
              body,
            });

            res.statusCode = result.status;
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Cache-Control', 'no-store');
            res.end(JSON.stringify(result.body));
          } catch (error) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Cache-Control', 'no-store');
            res.end(
              JSON.stringify({
                error: 'BAD_REQUEST',
                message:
                  error instanceof Error ? error.message : 'The request could not be read.',
              }),
            );
          }
        })();
      });
    },
  };
}
