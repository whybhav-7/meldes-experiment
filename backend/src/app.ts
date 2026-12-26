import express, { type Request, type Response, type NextFunction } from 'express';
import { createCorsMiddleware } from './config/cors.js';
import { validateMeldeParams, validateTargetLoops } from './middleware/validate.js';
import {
  DEFAULT_FORK_HZ,
  DEFAULT_PARAMS,
  EXPERIMENT_AIM,
  GRAVITY,
  HANGER_MASS_G,
  MAX_FORK_HZ,
  MAX_LENGTH_M,
  MAX_LOOPS,
  MAX_MASS_G,
  MIN_FORK_HZ,
  MIN_LENGTH_M,
  MIN_LOOPS,
  MIN_MASS_G,
  THREAD_MATERIALS,
  computeMeldeMetrics,
  decomposeSlottedWeights,
  solveResonance,
} from './physics/meldePhysics.js';

export function createApiRouter() {
  const router = express.Router();
  const corsMiddleware = createCorsMiddleware(process.env);

  // Apply CORS headers & respond cleanly to preflight OPTIONS requests on all /api routes
  router.use(corsMiddleware);
  router.options('*', corsMiddleware);

  // Parse bounded JSON payloads
  router.use(express.json({ limit: '16kb' }));

  // Health check endpoint (used by Render & frontend warmup)
  router.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'melde-experiment-backend',
      timestamp: new Date().toISOString(),
    });
  });

  // Authoritative lab apparatus constants, aim, and variable frequency / loop bounds
  router.get('/config', (_req: Request, res: Response) => {
    res.json({
      aim: EXPERIMENT_AIM,
      gravity: GRAVITY,
      defaultForkHz: DEFAULT_FORK_HZ,
      bounds: {
        minLengthMeters: MIN_LENGTH_M,
        maxLengthMeters: MAX_LENGTH_M,
        minMassGrams: MIN_MASS_G,
        maxMassGrams: MAX_MASS_G,
        hangerMassGrams: HANGER_MASS_G,
        minFrequencyHz: MIN_FORK_HZ,
        maxFrequencyHz: MAX_FORK_HZ,
        minLoops: MIN_LOOPS,
        maxLoops: MAX_LOOPS,
      },
      materials: THREAD_MATERIALS,
      defaults: DEFAULT_PARAMS,
    });
  });

  // Calculate standing wave metrics & slotted weight disc breakdown
  router.post('/calculate', (req: Request, res: Response) => {
    const parsed = validateMeldeParams(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const metrics = computeMeldeMetrics(parsed.value);
    const weights = decomposeSlottedWeights(parsed.value.massGrams);
    res.json({ params: parsed.value, metrics, weights });
  });

  // Auto-tune solver returning exact resonant length, hanging mass, and fork frequency
  router.post('/auto-tune', (req: Request, res: Response) => {
    const parsed = validateMeldeParams(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const loopParsed = validateTargetLoops(
      (req.body as Record<string, unknown> | undefined)?.targetLoops
    );
    if (!loopParsed.ok) {
      res.status(400).json({ error: loopParsed.error });
      return;
    }

    const solution = solveResonance(parsed.value, loopParsed.value);
    const tunedParams = {
      ...parsed.value,
      powerOn: true,
      lengthMeters: solution.lengthMeters,
      massGrams: solution.massGrams,
      frequencyHz: solution.frequencyHz,
    };
    const metrics = computeMeldeMetrics(tunedParams);

    res.json({
      solution,
      params: tunedParams,
      metrics,
      weights: decomposeSlottedWeights(tunedParams.massGrams),
    });
  });

  // Handle malformed JSON bodies cleanly
  router.use((err: Error & { status?: number }, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Invalid JSON payload.' });
      return;
    }
    next(err);
  });

  return router;
}

export function createBackendApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use('/api', createApiRouter());

  // Root ping for Render landing checks
  app.get('/', (_req: Request, res: Response) => {
    res.json({
      service: 'Melde Experiment API',
      health: '/api/health',
      config: '/api/config',
    });
  });

  // Fallback 404 JSON response
  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Route not found.' });
  });

  return app;
}
