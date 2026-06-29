import type { Request, Response, NextFunction } from 'express';
import { config } from '../config';

export function requireInternalSecret(req: Request, res: Response, next: NextFunction) {
  const provided = req.header('x-internal-secret');
  if (!provided || provided !== config.internalApiSecret) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}
