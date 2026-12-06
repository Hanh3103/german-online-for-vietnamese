import type { Request, Response, NextFunction } from 'express';
import { auth } from '../firebase.js';
import './requestContext.js';

/**
 * DEV ONLY. Set `USER_AUTH_DISABLED=true` to skip the learner token check.
 * Every authenticated request is treated as the fixed `dev-user` account.
 * Never enable this in a deployed environment.
 */
const userAuthDisabled = process.env.USER_AUTH_DISABLED === 'true';
if (userAuthDisabled) {
  console.warn(
    '[requireAuth] USER_AUTH_DISABLED=true — /api/me and progress routes use dev-user. Dev only!'
  );
}

/**
 * Middleware: verifies a Firebase ID token from the Authorization header.
 * Attaches req.uid on success; returns 401 on failure.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (userAuthDisabled) {
    req.uid = 'dev-user';
    req.isPro = true;
    next();
    return;
  }

  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid Authorization header' });
    return;
  }

  const token = header.split('Bearer ')[1];
  try {
    const decoded = await auth.verifyIdToken(token);
    req.uid = decoded.uid;
    req.isPro = decoded.pro === true;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

