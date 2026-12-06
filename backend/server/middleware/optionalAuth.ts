import type { Request, Response, NextFunction } from 'express';
import { auth } from '../firebase.js';
import './requestContext.js';

const userAuthDisabled = process.env.USER_AUTH_DISABLED === 'true';

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  if (userAuthDisabled) {
    req.uid = 'dev-user';
    req.isPro = true;
    next();
    return;
  }

  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    try {
      const decoded = await auth.verifyIdToken(header.slice('Bearer '.length));
      req.uid = decoded.uid;
      req.isPro = decoded.pro === true;
    } catch {
      // Public routes remain accessible when an optional token is invalid.
    }
  }
  next();
}
