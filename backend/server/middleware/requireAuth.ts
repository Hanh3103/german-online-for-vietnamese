import type { Request, Response, NextFunction } from 'express';
import { auth } from '../firebase.js';
import './requestContext.js';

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

