import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { ZodError } from 'zod';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  ConflictError,
  NotFoundError,
  createStudentForUser,
  deleteStudentForUser,
  getOrCreateUser,
  getStudentByIdForUser,
  getStudentSummaryForUser,
  listStudentsForUser,
  seedSampleStudentsForUser,
  updateStudentForUser,
} from './src/db/students.ts';
import {
  studentPayloadSchema,
  type SortDirection,
  type SortField,
} from './src/lib/validation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_SORT_FIELDS = new Set<SortField>([
  'roll_number',
  'full_name',
  'department',
  'year_of_study',
  'gpa',
  'created_at',
]);

function parsePositiveIntId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

function formatZodIssues(error: ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form');
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

async function resolveAppUser(req: AuthRequest) {
  const uid = req.user!.uid;
  const email = req.user!.email ?? '';
  const displayName = typeof req.user!.name === 'string' ? req.user!.name : undefined;
  return getOrCreateUser(uid, email, displayName);
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const configuredOrigins = (process.env['CORS_ORIGINS'] ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (configuredOrigins.length > 0) {
    app.use(
      cors({
        origin: configuredOrigins,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
      }),
    );
  }

  app.use(express.json({ limit: '1mb' }));

  // Public health check (no eager DB probe)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      service: 'student-management-api',
      timestamp: new Date().toISOString(),
    });
  });

  // Summary metrics endpoint
  app.get('/api/students/summary', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const user = await resolveAppUser(req);
      const summary = await getStudentSummaryForUser(user.id);
      res.status(200).json(summary);
    } catch (error) {
      next(error);
    }
  });

  // Seed 5 sample students on explicit user request
  app.post('/api/students/seed', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const user = await resolveAppUser(req);
      const inserted = await seedSampleStudentsForUser(user.id);
      const summary = await getStudentSummaryForUser(user.id);
      res.status(201).json({
        message:
          inserted > 0
            ? `Added ${inserted} sample student record${inserted === 1 ? '' : 's'}.`
            : 'All sample student records are already in your directory.',
        inserted,
        summary,
      });
    } catch (error) {
      next(error);
    }
  });

  // GET /api/students?search=&department=&year=&sortBy=&sortDir=
  app.get('/api/students', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const user = await resolveAppUser(req);

      const search = typeof req.query['search'] === 'string' ? req.query['search'] : undefined;
      const department =
        typeof req.query['department'] === 'string' ? req.query['department'] : undefined;

      let year: number | undefined;
      if (typeof req.query['year'] === 'string' && /^[1-4]$/.test(req.query['year'])) {
        year = Number.parseInt(req.query['year'], 10);
      }

      const rawSortBy = typeof req.query['sortBy'] === 'string' ? req.query['sortBy'] : 'created_at';
      const sortBy: SortField = ALLOWED_SORT_FIELDS.has(rawSortBy as SortField)
        ? (rawSortBy as SortField)
        : 'created_at';

      const rawSortDir = req.query['sortDir'] === 'asc' ? 'asc' : 'desc';
      const sortDir: SortDirection = rawSortDir;

      const students = await listStudentsForUser(user.id, {
        search,
        department,
        year,
        sortBy,
        sortDir,
      });

      res.status(200).json({ students, count: students.length });
    } catch (error) {
      next(error);
    }
  });

  // GET /api/students/:id
  app.get('/api/students/:id', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const id = parsePositiveIntId(String(req.params['id'] ?? ''));
      if (!id) {
        res.status(400).json({ error: 'Invalid student ID.' });
        return;
      }

      const user = await resolveAppUser(req);
      const student = await getStudentByIdForUser(user.id, id);
      res.status(200).json({ student });
    } catch (error) {
      next(error);
    }
  });

  // POST /api/students
  app.post('/api/students', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const parsed = studentPayloadSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Please correct the highlighted fields and try again.',
          fieldErrors: formatZodIssues(parsed.error),
        });
        return;
      }

      const user = await resolveAppUser(req);
      const student = await createStudentForUser(user.id, parsed.data);
      res.status(201).json({ student });
    } catch (error) {
      next(error);
    }
  });

  // PUT /api/students/:id
  app.put('/api/students/:id', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const id = parsePositiveIntId(String(req.params['id'] ?? ''));
      if (!id) {
        res.status(400).json({ error: 'Invalid student ID.' });
        return;
      }

      const parsed = studentPayloadSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Please correct the highlighted fields and try again.',
          fieldErrors: formatZodIssues(parsed.error),
        });
        return;
      }

      const user = await resolveAppUser(req);
      const student = await updateStudentForUser(user.id, id, parsed.data);
      res.status(200).json({ student });
    } catch (error) {
      next(error);
    }
  });

  // DELETE /api/students/:id
  app.delete('/api/students/:id', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const id = parsePositiveIntId(String(req.params['id'] ?? ''));
      if (!id) {
        res.status(400).json({ error: 'Invalid student ID.' });
        return;
      }

      const user = await resolveAppUser(req);
      const student = await deleteStudentForUser(user.id, id);
      res.status(200).json({ message: 'Student record deleted.', student });
    } catch (error) {
      next(error);
    }
  });

  // Unknown API route handler
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler (sanitized JSON responses)
  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof SyntaxError && 'body' in error) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    if (error instanceof ConflictError) {
      res.status(409).json({ error: error.message });
      return;
    }
    if (error instanceof NotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    console.error('Unhandled API error:', error);
    res.status(500).json({ error: 'An unexpected server error occurred. Please try again.' });
  });

  const isProduction = process.env['NODE_ENV'] === 'production';
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env['PORT'] ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`CampusLedger server running on http://0.0.0.0:${port}`);
  });
}

createServer().catch((error) => {
  console.error('Fatal server startup error:', error);
  process.exit(1);
});
