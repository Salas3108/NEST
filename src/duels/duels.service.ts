import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Duel, DuelAction, DuelStatus } from './duel.entity';
import { PlayersService } from '../players/players.service';
import { PlayActionDto } from './dto/play-action.dto';
import { DuelResultDto } from './dto/duel-result.dto';

@Injectable()
export class DuelsService {
  constructor(
    @InjectRepository(Duel)
    private duelsRepository: Repository<Duel>,
    private readonly playersService: PlayersService,
  ) {}

  /**
   * Détermine si l'action A gagne contre l'action B
   * @param actionA - Première action
   * @param actionB - Deuxième action
   * @returns true si A gagne contre B
   */
  private winsAgainst(actionA: DuelAction, actionB: DuelAction): boolean {
    const rules = {
      attack: 'dodge', // ATTACK bat DODGE
      dodge: 'defend', // DODGE bat DEFEND
      defend: 'attack', // DEFEND bat ATTACK
    };
    return rules[actionA] === actionB;
  }


  /**
   * Crée un nouveau duel entre deux joueurs
   * @param challengerId - Id du joueur qui lance le défi
   * @param targetId - Id du joueur ciblé
   * @returns Le duel créé
   */
  async challenge(challengerId: number, targetId: number): Promise<Duel> {
    // 1. Vérifier que les deux joueurs existent
    const challenger = await this.playersService.findOne(challengerId);
    const target = await this.playersService.findOne(targetId);

    // 2. Vérifier qu'il s'agit de 2 joueurs différents
    if (challengerId === targetId) {
      throw new BadRequestException('Un joueur ne peut pas se défier lui-même');
    }

    // 3. Créer le duel avec le DuelRepository
    const duel = this.duelsRepository.create({
      challengerId,
      targetId,
      challengerAction: null,
      targetAction: null,
      status: DuelStatus.PENDING,
    });

    // 4. Sauvegarder et retourner ce duel
    return this.duelsRepository.save(duel);
  }

  /**
   * Résout un duel et détermine le gagnant
   * @param duel - Le duel à résoudre
   * @returns Le résultat du duel
   */
  private async resolveDuel(duel: Duel): Promise<any> {
    // 1. Récupérer les actions des 2 joueurs
    const { challengerAction, targetAction } = duel;

    // 2. Déterminer le gagnant
    let winnerId: number | null = null;
    let winnerUsername: string | null = null;
    let result = '';
    if (challengerAction && targetAction) {
      if (challengerAction === targetAction) {
        result = 'Égalité';
      } else if (this.winsAgainst(challengerAction, targetAction)) {
        winnerId = duel.challengerId;
        winnerUsername = duel.challenger?.username || null;
        result = 'Le challenger remporte le duel !';
      } else if (this.winsAgainst(targetAction, challengerAction)) {
        winnerId = duel.targetId;
        winnerUsername = duel.target?.username || null;
        result = 'Le défenseur remporte le duel !';
      }
    }

    // 3. Mettre à jour le duel avec le vainqueur et son statut qui devient COMPLETED
    duel.status = DuelStatus.COMPLETED;
    duel.winnerId = winnerId;

    // 4. Sauvegarder le duel
    await this.duelsRepository.save(duel);

    // 5. Points par défaut (le bonus sera appliqué par l'interceptor)
    let pointsEarned = 1;

    // 6. Mettre à jour les stats si il y a un gagnant
    if (winnerId) {
      await this.updatePlayerStats(duel.id, pointsEarned);
    }

    // 7. Retourner les informations nécessaires
    return {
      duelId: duel.id,
      winnerId,
      winnerUsername,
      challengerAction,
      targetAction,
      result,
      bonusApplied: duel.bonusApplied || false,
      bonusMessage: duel.bonusMessage || null,
      pointsEarned,
    };
  }

  /**
   * Permet à un joueur de jouer son action dans un duel
   * @param duelId - Id du duel
   * @param playerId - Id du joueur qui joue
   * @param playActionDto - L'action choisie
   * @returns Le résultat du duel (si les deux ont joué) ou le duel en attente
   */
  async play(duelId: number, playerId: number, playActionDto: PlayActionDto): Promise<any> {
    // 1. Récupérer le duel avec le duelsRepository
    const duel = await this.duelsRepository.findOne({ where: { id: duelId } });

    // 2. Vérifier que ce duel existe
    if (!duel) {
      throw new NotFoundException('Duel non trouvé');
    }

    // 3. S'assurer que le joueur fait partie du duel
    if (duel.challengerId !== playerId && duel.targetId !== playerId) {
      throw new BadRequestException('Ce joueur ne fait pas partie de ce duel');
    }

    // 4. Vérifier si le duel est déjà terminé
    if (duel.status === 'completed') {
      throw new BadRequestException('Le duel est déjà terminé');
    }

    // 5. Vérifier si le joueur a déjà joué
    if ((duel.challengerId === playerId && duel.challengerAction) ||
        (duel.targetId === playerId && duel.targetAction)) {
      throw new BadRequestException('Ce joueur a déjà joué');
    }

    // 6. Enregistrer l'action du joueur
    if (duel.challengerId === playerId) {
      duel.challengerAction = playActionDto.action;
    } else if (duel.targetId === playerId) {
      duel.targetAction = playActionDto.action;
    }

    // 7. Sauvegarder le duel
    await this.duelsRepository.save(duel);

    // 8. Si les 2 joueurs du duel ont joué, alors on peut résoudre le duel
    if (duel.challengerAction && duel.targetAction) {
      return this.resolveDuel(duel);
    }

    // Sinon on retourne un message d'attente
    return {
      duelId: duel.id,
      message: "Action enregistrée. En attente de l'adversaire...",
      status: 'pending',
    };
  }

  
  /**
   * Met à jour les statistiques des joueurs après un duel
   * @param duelId - Id du duel
   * @param pointsEarned - Points gagnés par le vainqueur
   */
  async updatePlayerStats(duelId: number, pointsEarned: number): Promise<void> {
    // Récupérer le duel avec les infos de gagnant/perdant
    const duel = await this.duelsRepository.findOne({ where: { id: duelId } });
    if (!duel) return;
    if (!duel.winnerId) return;
    // Gagnant
    await this.playersService.updateStats(duel.winnerId, true, pointsEarned);
    // Perdant
    const loserId = duel.challengerId === duel.winnerId ? duel.targetId : duel.challengerId;
    await this.playersService.updateStats(loserId, false, 0);
  }

  /**
   * Récupère l'historique des duels d'un joueur
   * @param playerId - Id du joueur
   * @returns La liste des duels du joueur
   */
  async getMyDuels(playerId: number): Promise<Duel[]> {
    return this.duelsRepository.find({
      where: [
        { challengerId: playerId },
        { targetId: playerId },
      ],
      relations: ['challenger', 'target'],
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Récupère un duel par son Id
   * @param duelId - Id du duel
   * @returns Le duel
   */
  async findOne(duelId: number): Promise<Duel> {
    const duel = await this.duelsRepository.findOne({
      where: { id: duelId },
      relations: ['challenger', 'target'],
    });

    if (!duel) {
      throw new NotFoundException('Duel non trouvé');
    }

    return duel;
  }

  /**
   * Récupère tous les duels en attente d'un joueur
   * @param playerId - Id du joueur
   * @returns La liste des duels en attente
   */
  async getPendingDuels(playerId: number): Promise<Duel[]> {
    return this.duelsRepository.find({
      where: [
        { targetId: playerId, status: DuelStatus.PENDING },
        { challengerId: playerId, status: DuelStatus.PENDING },
      ],
      relations: ['challenger', 'target'],
      order: { createdAt: 'DESC' },
    });
  }
}
