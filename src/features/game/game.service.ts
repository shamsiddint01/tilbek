import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { NinjaGameScore } from './entities/ninja-game-score.entity';

const pointsPerJump = 100;
const leaderboardSize = 10;

@Injectable()
export class GameService {
  constructor(private readonly dataSource: DataSource) {}

  async listLeaderboard() {
    const scores = await this.dataSource
      .getRepository(NinjaGameScore)
      .createQueryBuilder('score')
      .innerJoinAndSelect('score.user', 'user')
      .orderBy('score.completedJumps', 'DESC')
      .addOrderBy('score.score', 'DESC')
      .addOrderBy('score.createdAt', 'ASC')
      .take(leaderboardSize)
      .getMany();

    return scores.map((score) => ({
      id: score.id,
      username: score.user.username,
      completedJumps: score.completedJumps,
      score: score.score,
      createdAt: score.createdAt,
    }));
  }

  async recordScore(userId: number, completedJumps: number) {
    const repository = this.dataSource.getRepository(NinjaGameScore);
    const result = repository.create({
      userId,
      completedJumps,
      score: completedJumps * pointsPerJump,
    });
    const saved = await repository.save(result);
    const user = await this.dataSource
      .getRepository(NinjaGameScore)
      .createQueryBuilder('score')
      .innerJoin('score.user', 'user')
      .select('user.username', 'username')
      .where('score.id = :id', { id: saved.id })
      .getRawOne<{ username: string }>();

    if (!user) {
      throw new Error('Saved ninja game score has no user.');
    }

    return {
      id: saved.id,
      username: user.username,
      completedJumps: saved.completedJumps,
      score: saved.score,
      createdAt: saved.createdAt,
    };
  }
}
