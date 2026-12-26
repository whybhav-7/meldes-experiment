import cors, { type CorsOptions } from 'cors';

const DEFAULT_LOCAL_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:4173',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:4173',
  'http://127.0.0.1:5173',
];

export function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '').toLowerCase();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Converts an allowlist pattern into an exact origin matcher.
 * Supports exact origins (e.g. "https://melde-lab.vercel.app") and
 * single-segment host wildcards (e.g. "https://melde-lab-*.vercel.app").
 */
export function buildAllowedOriginPatterns(env: NodeJS.ProcessEnv = process.env): {
  exact: Set<string>;
  wildcards: RegExp[];
} {
  const exact = new Set<string>();
  const wildcards: RegExp[] = [];

  const isProd = env.NODE_ENV === 'production';
  if (!isProd) {
    for (const localOrigin of DEFAULT_LOCAL_ORIGINS) {
      exact.add(normalizeOrigin(localOrigin));
    }
  }

  const rawList: string[] = [];
  if (env.FRONTEND_URL) rawList.push(env.FRONTEND_URL);
  if (env.APP_URL) rawList.push(env.APP_URL);
  if (env.ALLOWED_ORIGINS) {
    rawList.push(...env.ALLOWED_ORIGINS.split(','));
  }

  for (const raw of rawList) {
    const cleaned = normalizeOrigin(raw);
    if (!cleaned || cleaned === '*') continue;

    if (cleaned.includes('*')) {
      // Only allow safe http/https wildcard patterns scoped to a specific domain
      if (!/^https?:\/\/[a-z0-9.*-]+(?::\d+)?$/i.test(cleaned)) continue;
      const pattern = '^' + cleaned.split('*').map(escapeRegex).join('[a-z0-9-]+') + '$';
      wildcards.push(new RegExp(pattern, 'i'));
    } else {
      exact.add(cleaned);
    }
  }

  return { exact, wildcards };
}

export function isOriginAllowed(
  origin: string | undefined,
  env: NodeJS.ProcessEnv = process.env
): boolean {
  // Non-browser requests (curl, Render health checks, server-to-server) omit Origin
  if (!origin) return true;

  const normalized = normalizeOrigin(origin);
  const { exact, wildcards } = buildAllowedOriginPatterns(env);

  if (exact.has(normalized)) return true;
  if (wildcards.some((re) => re.test(normalized))) return true;

  // Allow localhost origins during development or if explicitly added in production
  if (env.NODE_ENV !== 'production') {
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)) {
      return true;
    }
  }

  return false;
}

export function createCorsOptions(env: NodeJS.ProcessEnv = process.env): CorsOptions {
  return {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin, env)) {
        // Echo the validated origin (never throws a 500 error)
        callback(null, true);
      } else {
        // Cleanly omit CORS headers for unlisted cross-origin callers
        callback(null, false);
      }
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept', 'X-Requested-With'],
    credentials: false,
    maxAge: 86400,
    optionsSuccessStatus: 204,
  };
}

export function createCorsMiddleware(env: NodeJS.ProcessEnv = process.env) {
  return cors(createCorsOptions(env));
}
