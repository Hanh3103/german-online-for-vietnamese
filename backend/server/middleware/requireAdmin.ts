import type { Request, Response, NextFunction } from 'express';
import { auth } from '../firebase.js';
import './requestContext.js';

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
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
