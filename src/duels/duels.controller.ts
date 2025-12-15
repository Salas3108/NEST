import {
  Controller,
  Post,
  Body,
  Param,
  Get,
  UseGuards,
  UseInterceptors,
  UseFilters,
  ParseIntPipe,
} from '@nestjs/common';
import { DuelsService } from './duels.service';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { PlayActionDto } from './dto/play-action.dto';
import { BonusInterceptor } from './bonus.interceptor';
import { DuelExceptionFilter } from './duel-exception.filter';
import { DuelResponseDto } from './dto/duel-response.dto';

@Controller('duels')
@UseGuards(AuthGuard)

export class DuelsController {
  // Injection du service DuelsService
  constructor(private readonly duelsService: DuelsService) {}

  /**
   * Récupérer un duel spécifique
   * @param duelId - Id du duel
   * @returns Le duel demandé
   */
  @Get(':duelId')
  async getDuel(@Param('duelId', ParseIntPipe) duelId: number): Promise<DuelResponseDto> {
    const duel = await this.duelsService.findOne(duelId);
    return this.toDuelResponseDto(duel);
  }

  /**
   * Jouer son action dans un duel
   * @param user - L'utilisateur courant
   * @param duelId - Id du duel
   * @param playActionDto - L'action choisie
   * @returns Le résultat du duel ou le duel en attente
   */
  @Post(':duelId/play')
  @UseInterceptors(BonusInterceptor)
  async play(
    @CurrentUser() user: any,
    @Param('duelId', ParseIntPipe) duelId: number,
    @Body() playActionDto: PlayActionDto,
  ): Promise<any> {
    // user.sub contient l'id du joueur (JWT)
    const result = await this.duelsService.play(duelId, user.sub, playActionDto);
    if (result && result.winnerId && typeof result.pointsEarned === 'number') {
      await this.duelsService.updatePlayerStats(result.duelId, result.pointsEarned);
    }
    return result;
  }

  /**
   * Créer un nouveau duel en défiant un autre joueur
   * @param user - L'utilisateur courant
   * @param targetId - Id du joueur ciblé
   * @returns Le duel créé
   */
  @Post('challenge/:targetId')
  async challenge(
    @CurrentUser() user: any,
    @Param('targetId', ParseIntPipe) targetId: number,
  ): Promise<DuelResponseDto> {
    const duel = await this.duelsService.challenge(user.sub, targetId);
    return this.toDuelResponseDto(duel);
  }

  /**
   * Récupérer l'historique des duels d'un joueur
   * @param user - L'utilisateur courant
   * @returns La liste des duels du joueur
   */
  @Get('my-duels')
  async getMyDuels(@CurrentUser() user: any): Promise<DuelResponseDto[]> {
    const duels = await this.duelsService.getMyDuels(user.sub);
    return duels.map(duel => this.toDuelResponseDto(duel));
  }

  /**
   * Récupérer les duels en attente
   * @param user - L'utilisateur courant
   * @returns La liste des duels en attente
   */
  @Get('pending')
  async getPendingDuels(@CurrentUser() user: any): Promise<DuelResponseDto[]> {
    const duels = await this.duelsService.getPendingDuels(user.sub);
    return duels.map(duel => this.toDuelResponseDto(duel));
  }


  /**
   * Convertit une entité Duel en DTO de réponse
   * @param duel - L'entité Duel
   * @returns Le DTO de réponse DuelResponseDto
   */
  private toDuelResponseDto(duel: any): DuelResponseDto {
    return {
      id: duel.id,
      challengerId: duel.challengerId,
      challengerUsername: duel.challenger?.username || 'Unknown',
      targetId: duel.targetId,
      targetUsername: duel.target?.username || 'Unknown',
      challengerAction: duel.challengerAction,
      targetAction: duel.targetAction,
      status: duel.status,
      winnerId: duel.winnerId,
      winnerUsername: duel.winnerId 
        ? (duel.winnerId === duel.challengerId 
            ? duel.challenger?.username 
            : duel.target?.username)
        : null,
      bonusApplied: duel.bonusApplied || false,
      bonusMessage: duel.bonusMessage,
      createdAt: duel.createdAt,
    };
  }
}
