import type { Request, Response, NextFunction } from 'express';
import { auth } from '../firebase.js';
import './requestContext.js';

/**
 * DEV ONLY. Set `ADMIN_AUTH_DISABLED=true` to skip the admin token check.
 * Never enable this in a deployed environment — it makes every `/api/admin`
 * endpoint publicly writable.
 */
const adminAuthDisabled = process.env.ADMIN_AUTH_DISABLED === 'true';
if (adminAuthDisabled) {
  console.warn(
    '[requireAdmin] ADMIN_AUTH_DISABLED=true — /api/admin is UNAUTHENTICATED. Dev only!'
  );
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (adminAuthDisabled) {
    req.uid = 'dev-admin';
    req.isPro = true;
    next();
    return;
  }

  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid Authorization header' });
    return;
  }

  try {
    const decoded = await auth.verifyIdToken(header.slice('Bearer '.length));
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
