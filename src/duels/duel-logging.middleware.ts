import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class DuelLoggingMiddleware implements NestMiddleware {

  use(req: Request, res: Response, next: NextFunction) {
    if (req.url.includes('/duels')) {
      console.log(`[Duel] ${req.method} ${req.originalUrl}`);
      if (req.body && Object.keys(req.body).length > 0) {
        console.log('[Duel] Body:', JSON.stringify(req.body));
      }
    }
    next();
  }
}
