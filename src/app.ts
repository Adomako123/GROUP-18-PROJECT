import fs from 'node:fs';
import path from 'node:path';
import express, { Express, Request, Response } from 'express';
import { notify } from './mailer.js';
import { isValidServiceId, safeNextUrl } from './clinic-utils.js';

export interface FirebaseAppletConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket: string;
  messagingSenderId: string;
}

export interface VerifiedTokenUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

export interface AppDependencies {
  verifyToken?: (idToken: string) => Promise<VerifiedTokenUser | null>;
  sendEmail?: (subject: string, message: string, recipient: string) => Promise<void>;
}

export const BOOTSTRAP_ADMIN_EMAIL = 'adomakoserwaabonsu@gmail.com';

export function loadFirebaseConfig(): FirebaseAppletConfig {
  const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
  return JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseAppletConfig;
}

export async function verifyFirebaseIdToken(
  apiKey: string,
  idToken: string
): Promise<VerifiedTokenUser | null> {
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
      }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user?.email) return null;
    return {
      uid: user.localId,
      email: user.email,
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

export function createApp(deps: AppDependencies = {}): Express {
  const firebaseConfig = loadFirebaseConfig();
  const verifyToken =
    deps.verifyToken ?? ((token: string) => verifyFirebaseIdToken(firebaseConfig.apiKey, token));
  const sendEmail = deps.sendEmail ?? notify;

  const app = express();
  app.set('trust proxy', 1);
  app.set('view engine', 'ejs');
  app.set('views', path.join(process.cwd(), 'views'));

  app.get('/favicon.ico', (_req: Request, res: Response) => {
    res.status(204).end();
  });

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(express.static(path.join(process.cwd(), 'public')));

  app.get('/firebase-applet-config.json', (_req: Request, res: Response) => {
    res.json(firebaseConfig);
  });

  app.get('/', (_req: Request, res: Response) => {
    res.render('booking/home');
  });

  app.get(['/accounts/login', '/login', '/register'], (req: Request, res: Response) => {
    res.render('registration/login', {
      nextUrl: safeNextUrl(req.query.next),
      isRegisterPage: req.path.startsWith('/register'),
    });
  });

  app.get('/book/:serviceId', (req: Request, res: Response) => {
    const serviceId = String(req.params.serviceId ?? '').trim();
    if (!isValidServiceId(serviceId)) {
      res.status(404).send('Service not found.');
      return;
    }
    res.render('booking/book', { serviceId });
  });

  app.get('/my', (_req: Request, res: Response) => {
    res.render('booking/my_appointments');
  });

  app.get('/queue', (_req: Request, res: Response) => {
    res.render('booking/queue');
  });

  app.get('/admin', (req: Request, res: Response) => {
    const statusFilter =
      typeof req.query.status === 'string' ? req.query.status : 'all';
    res.render('booking/admin', { statusFilter });
  });

  app.post('/api/notify', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
    if (!token) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const verifiedUser = await verifyToken(token);
    if (!verifiedUser || !verifiedUser.emailVerified) {
      res.status(401).json({ error: 'Invalid or unverified token' });
      return;
    }

    const subject = String(req.body?.subject ?? '').slice(0, 200);
    const message = String(req.body?.message ?? '').slice(0, 2000);
    const requestedRecipient = String(req.body?.recipient ?? '').trim();

    if (!subject || !message) {
      res.status(400).json({ error: 'Subject and message are required' });
      return;
    }

    const isStaff = verifiedUser.email === BOOTSTRAP_ADMIN_EMAIL;
    const recipient =
      isStaff && requestedRecipient ? requestedRecipient : verifiedUser.email;

    await sendEmail(subject, message, recipient);
    res.json({ ok: true });
  });

  return app;
}
