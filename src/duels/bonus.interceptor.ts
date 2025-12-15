import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable()
export class BonusInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    return next.handle().pipe(
      map((data) => {
        // Appliquer le bonus/malus uniquement si le duel est terminé et qu'il y a un vainqueur
        if (data && typeof data.pointsEarned === 'number' && data.winnerId) {
          let points = data.pointsEarned;
          let bonusApplied = false;
          let bonusMessage: string | null = null;
          const rand = Math.random();

          if (rand < 0.10) { // 10% de chance de doubler les points
            points *= 2;
            bonusApplied = true;
            bonusMessage = 'Félicitations ! Vos points sont doublés !';
          } else if (rand < 0.15) { // 5% de chances de ne donner aucun point
            points = 0;
            bonusApplied = true;
            bonusMessage = 'Pas de chance, aucun point gagné.';
          } else if (rand < 0.25) { // 10% de chances de donner 1 point supplémentaire
            points += 1;
            bonusApplied = true;
            bonusMessage = 'Bonus : 1 point supplémentaire !';
          }

          data.bonusApplied = bonusApplied;
          data.bonusMessage = bonusMessage;
          data.pointsEarned = points;
        }
        return data;
      }),
    );
  }
}
