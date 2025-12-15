import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class DuelExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    // 1. Récupérer le contexte HTTP
    const ctx = host.switchToHttp();
    // 2. Récupérer la réponse du contexte
    const response = ctx.getResponse<Response>();

    // 3. Récupérer le statut (500 par défaut)
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Erreur lors du duel';

    // 5. Récupérer le statut et le message de l'exception capturée
    if (exception instanceof HttpException) {
      status = exception.getStatus();
      message = exception.message || message;
    }

    // 6. Répondre avec le JSON demandé
    response.status(status).json({
      status,
      message,
      timestamp: new Date().toISOString(),
      context: 'duel',
    });
  }
}
