import type { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { isLocalSessionToken, verifySessionToken } from '../lib/localAuth.ts';

export interface VerifiedUserClaims {
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
  provider: 'firebase' | 'email';
}

export interface AuthRequest extends Request {
  user?: VerifiedUserClaims;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  if (isLocalSessionToken(token)) {
    const claims = verifySessionToken(token);
    if (!claims) {
      res.status(401).json({ error: 'Unauthorized: Invalid or expired session' });
      return;
    }
    req.user = {
      uid: claims.uid,
      email: claims.email,
      name: claims.name,
      provider: 'email',
    };
    next();
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = {
      uid: decoded.uid,
      email: decoded.email,
      name: typeof decoded.name === 'string' ? decoded.name : undefined,
      picture: typeof decoded.picture === 'string' ? decoded.picture : undefined,
      provider: 'firebase',
    };
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};
