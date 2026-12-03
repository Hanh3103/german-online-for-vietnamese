import { Request, Response, NextFunction } from 'express';
import { auth } from '../firebase.js';

// Augment Express Request to carry the decoded Firebase user
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      uid?: string;
      isPro?: boolean;
    }
  }
}

/**
 * Middleware: verifies a Firebase ID token from the Authorization header.
 * Attaches req.uid on success; returns 401 on failure.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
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

/**
 * Middleware: verifies a Firebase ID token and requires the admin custom claim.
 */
export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid Authorization header' });
    return;
  }

  try {
    const decoded = await auth.verifyIdToken(header.split('Bearer ')[1]);
    if (decoded.admin !== true) {
      res.status(403).json({ error: 'Admin access required' });
      return;
    }

    req.uid = decoded.uid;
    req.isPro = decoded.pro === true;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/**
 * Middleware: same as requireAuth but non-blocking.
 * Attaches req.uid if a valid token is present; otherwise continues without it.
 * Use for routes that behave differently when logged in (e.g. bookmark state).
 */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    try {
      const decoded = await auth.verifyIdToken(header.split('Bearer ')[1]);
      req.uid = decoded.uid;
      req.isPro = decoded.pro === true;
    } catch {
      // ignore invalid tokens — treat as unauthenticated
    }
  }
  next();
}
