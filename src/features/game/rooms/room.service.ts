import {
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { DataSource, In } from 'typeorm';
import { CefrLevel } from '../../../core/database/enums';
import { User } from '../../auth/entities/user.entity';
import { Word } from '../../dictionary/entities/word.entity';
import { buildQuestions } from './questions';
import {
  answerQuestion,
  assertCanStart,
  createRoom,
  joinRoom,
  leaveRoom,
  questionCount,
  Room,
  RoomError,
  startGame,
  viewRoom,
  visit,
} from './room';

// No 0, O, 1, I or L: people read the code out loud.
const codeLetters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const codeLength = 5;
const idleMs = 30 * 60_000;
const maxRooms = 500;

/**
 * Rooms live in memory: a game takes two or three minutes and leaves nothing
 * to keep. Restarting the server ends open games, and running several copies
 * of the server would need shared storage here.
 */
@Injectable()
export class RoomService {
  private readonly rooms = new Map<string, Room>();

  constructor(private readonly dataSource: DataSource) {}

  async create(userId: number, level?: CefrLevel) {
    const user = await this.findUser(userId);
    const now = Date.now();
    this.dropIdle(now);
    this.leaveAll(userId);
    if (this.rooms.size >= maxRooms) {
      throw new HttpException('Too many games are open. Try again later.', HttpStatus.TOO_MANY_REQUESTS);
    }
    const room = createRoom(this.newCode(), level ?? null, user, now);
    this.rooms.set(room.code, room);
    return viewRoom(room, userId, now);
  }

  async join(userId: number, code: string) {
    const user = await this.findUser(userId);
    const now = Date.now();
    const room = this.findRoom(code, now);
    return this.play(() => {
      joinRoom(room, user, now);
      this.leaveAll(userId, room);
      visit(room, userId, now);
      return viewRoom(room, userId, now);
    });
  }

  view(userId: number, code: string) {
    const now = Date.now();
    const room = this.findRoom(code, now);
    return this.play(() => {
      visit(room, userId, now);
      return viewRoom(room, userId, now);
    });
  }

  async start(userId: number, code: string) {
    const room = this.findRoom(code, Date.now());
    this.play(() => assertCanStart(room, userId));
    const questions = await this.pickQuestions(room.level);
    if (questions.length === 0) {
      throw new ConflictException('There are not enough words for this level.');
    }
    return this.play(() => {
      const now = Date.now();
      startGame(room, userId, questions, now);
      visit(room, userId, now);
      return viewRoom(room, userId, now);
    });
  }

  answer(userId: number, code: string, questionIndex: number, choice: number) {
    const now = Date.now();
    const room = this.findRoom(code, now);
    return this.play(() => {
      visit(room, userId, now);
      answerQuestion(room, userId, questionIndex, choice, now);
      return viewRoom(room, userId, now);
    });
  }

  leave(userId: number, code: string) {
    const room = this.rooms.get(code.toUpperCase());
    if (room) this.removePlayer(room, userId);
  }

  private async pickQuestions(level: string | null) {
    const picked = this.dataSource
      .getRepository(Word)
      .createQueryBuilder('word')
      .select('word.id', 'id')
      .where('EXISTS (SELECT 1 FROM translations t WHERE t.word_id = word.id)');
    if (level) {
      picked.andWhere(
        `EXISTS (SELECT 1 FROM meanings m
          WHERE m.word_id = word.id AND m.cefr_level = :level)`,
        { level },
      );
    }
    const rows = await picked
      .orderBy('RANDOM()')
      .limit(questionCount * 4)
      .getRawMany<{ id: number }>();
    if (rows.length === 0) return [];
    const found = await this.dataSource.getRepository(Word).find({
      where: { id: In(rows.map(({ id }) => id)) },
      relations: { translations: true },
    });
    // The database returns them in its own order, so put the random one back.
    const byId = new Map(found.map((word) => [word.id, word]));
    return buildQuestions(
      rows.flatMap(({ id }) => byId.get(id) ?? []).map(({ id, translations, value }) => ({
        id,
        value,
        translations: translations
          .sort((a, b) => a.position - b.position || a.id - b.id)
          .map((translation) => translation.value.trim())
          .filter(Boolean),
      })),
      questionCount,
    );
  }

  private async findUser(userId: number) {
    const user = await this.dataSource
      .getRepository(User)
      .findOne({ select: { id: true, username: true }, where: { id: userId } });
    if (!user) throw new UnauthorizedException();
    return { id: user.id, username: user.username };
  }

  private findRoom(code: string, now: number) {
    const room = this.rooms.get(code.toUpperCase());
    if (!room || now - room.lastUsed > idleMs) {
      throw new NotFoundException('There is no game with this code.');
    }
    return room;
  }

  /** Someone plays in one room at a time. */
  private leaveAll(userId: number, except?: Room) {
    for (const room of this.rooms.values()) {
      if (room !== except && room.players.some(({ id }) => id === userId)) {
        this.removePlayer(room, userId);
      }
    }
  }

  private removePlayer(room: Room, userId: number) {
    leaveRoom(room, userId);
    if (room.players.length === 0) this.rooms.delete(room.code);
  }

  private dropIdle(now: number) {
    for (const room of this.rooms.values()) {
      if (now - room.lastUsed > idleMs) this.rooms.delete(room.code);
    }
  }

  private newCode() {
    let code: string;
    do {
      code = Array.from({ length: codeLength }, () => codeLetters[randomInt(codeLetters.length)]).join('');
    } while (this.rooms.has(code));
    return code;
  }

  private play<T>(action: () => T): T {
    try {
      return action();
    } catch (error) {
      if (!(error instanceof RoomError)) throw error;
      switch (error.code) {
        case 'started':
          throw new ConflictException('This game has already started.');
        case 'full':
          throw new ConflictException('This game is full.');
        case 'late':
          throw new ConflictException('Time for this question is over.');
        case 'notHost':
          throw new ForbiddenException('Only the host can start the game.');
        case 'notPlayer':
          throw new ForbiddenException('Join the game first.');
      }
    }
  }
}
