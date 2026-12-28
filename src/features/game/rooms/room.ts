import type { Question } from './questions';

/**
 * The rules of a game with friends. Nothing here waits or uses a timer: every
 * request passes the current time, and `advance` moves the game on to it.
 */

export const maxPlayers = 8;
export const questionCount = 10;
export const questionMs = 15_000;
export const revealMs = 3_500;
/** A player who has not asked for news this long no longer holds up the others. */
export const awayMs = 8_000;
const rightPoints = 100;
const speedPoints = 50;

export interface GivenAnswer {
  choice: number;
  points: number;
}

export interface Player {
  id: number;
  username: string;
  lastSeen: number;
  /** When this player first got the question on screen, so a slow connection costs nothing. */
  shownAt: number | null;
  /** One place for every question of this game; `undefined` when not answered. */
  answers: (GivenAnswer | undefined)[];
}

export type RoomPhase = 'lobby' | 'question' | 'reveal' | 'finished';

export interface Room {
  code: string;
  hostId: number;
  level: string | null;
  phase: RoomPhase;
  /** When the current question or reveal ends. */
  phaseEndsAt: number;
  /** Goes up with every new game in the same room. */
  round: number;
  questionIndex: number;
  questions: Question[];
  players: Player[];
  lastUsed: number;
}

export type RoomErrorCode = 'started' | 'full' | 'notHost' | 'notPlayer' | 'late';

export class RoomError extends Error {
  constructor(readonly code: RoomErrorCode) {
    super(code);
  }
}

export function createRoom(
  code: string,
  level: string | null,
  host: { id: number; username: string },
  now: number,
): Room {
  const room: Room = {
    code,
    hostId: host.id,
    level,
    phase: 'lobby',
    phaseEndsAt: 0,
    round: 0,
    questionIndex: 0,
    questions: [],
    players: [],
    lastUsed: now,
  };
  joinRoom(room, host, now);
  return room;
}

export function findPlayer(room: Room, userId: number): Player {
  const player = room.players.find(({ id }) => id === userId);
  if (!player) throw new RoomError('notPlayer');
  return player;
}

export function joinRoom(
  room: Room,
  user: { id: number; username: string },
  now: number,
) {
  room.lastUsed = now;
  const known = room.players.find(({ id }) => id === user.id);
  if (known) {
    known.lastSeen = now;
    return;
  }
  if (isRunning(room)) throw new RoomError('started');
  if (room.players.length >= maxPlayers) throw new RoomError('full');
  room.players.push({ ...user, lastSeen: now, shownAt: null, answers: [] });
}

export function leaveRoom(room: Room, userId: number) {
  room.players = room.players.filter(({ id }) => id !== userId);
  if (room.hostId === userId && room.players.length > 0) {
    room.hostId = room.players[0].id;
  }
}

/** Marks the player as present. The first look at a question starts their clock. */
export function visit(room: Room, userId: number, now: number) {
  const player = findPlayer(room, userId);
  player.lastSeen = now;
  room.lastUsed = now;
  advance(room, now);
  if (room.phase === 'question') player.shownAt ??= now;
}

export function startGame(
  room: Room,
  userId: number,
  questions: Question[],
  now: number,
) {
  assertCanStart(room, userId);
  room.round += 1;
  room.questions = questions;
  for (const player of room.players) player.answers = [];
  showQuestion(room, 0, now);
}

export function assertCanStart(room: Room, userId: number) {
  findPlayer(room, userId);
  if (room.hostId !== userId) throw new RoomError('notHost');
  if (isRunning(room)) throw new RoomError('started');
}

export function answerQuestion(
  room: Room,
  userId: number,
  questionIndex: number,
  choice: number,
  now: number,
) {
  const player = findPlayer(room, userId);
  if (room.phase !== 'question' || room.questionIndex !== questionIndex) {
    throw new RoomError('late');
  }
  // Only the first answer counts.
  if (player.answers[questionIndex]) return;
  const taken = Math.min(now - (player.shownAt ?? now), questionMs);
  const isRight = room.questions[questionIndex].answer === choice;
  player.answers[questionIndex] = {
    choice,
    points: isRight
      ? rightPoints + Math.round(speedPoints * (1 - taken / questionMs))
      : 0,
  };
  advance(room, now);
}

/** Moves the game to where it is at this time. */
export function advance(room: Room, now: number) {
  if (now - (hostOf(room)?.lastSeen ?? 0) > awayMs) {
    const present = room.players.find(({ lastSeen }) => now - lastSeen <= awayMs);
    if (present) room.hostId = present.id;
  }

  if (room.phase === 'question') {
    const waiting = room.players.some(
      ({ answers, lastSeen }) =>
        now - lastSeen <= awayMs && !answers[room.questionIndex],
    );
    if (!waiting || now >= room.phaseEndsAt) {
      room.phase = 'reveal';
      room.phaseEndsAt = now + revealMs;
    }
  } else if (room.phase === 'reveal' && now >= room.phaseEndsAt) {
    if (room.questionIndex + 1 < room.questions.length) {
      showQuestion(room, room.questionIndex + 1, now);
    } else {
      room.phase = 'finished';
    }
  }
}

export function isRunning(room: Room) {
  return room.phase === 'question' || room.phase === 'reveal';
}

/** What one player may know. The right answer stays here until the reveal. */
export function viewRoom(room: Room, userId: number, now: number) {
  const { phase, questionIndex } = room;
  const me = findPlayer(room, userId);
  const question = isRunning(room) ? room.questions[questionIndex] : undefined;
  const showAnswers = phase !== 'question';
  return {
    code: room.code,
    level: room.level,
    phase,
    round: room.round,
    hostId: room.hostId,
    myId: me.id,
    msLeft: isRunning(room) ? Math.max(0, room.phaseEndsAt - now) : null,
    phaseMs: phase === 'question' ? questionMs : phase === 'reveal' ? revealMs : null,
    questionIndex,
    questionCount: room.questions.length || questionCount,
    question: question
      ? {
          word: question.word,
          choices: question.choices,
          myChoice: me.answers[questionIndex]?.choice ?? null,
          answer: phase === 'reveal' ? question.answer : null,
        }
      : null,
    players: room.players
      .map((player) => {
        const counted = player.answers.filter(
          (answer, index) => answer && (showAnswers || index < questionIndex),
        ) as GivenAnswer[];
        return {
          id: player.id,
          username: player.username,
          isHere: now - player.lastSeen <= awayMs,
          hasAnswered: isRunning(room) && Boolean(player.answers[questionIndex]),
          points: counted.reduce((sum, { points }) => sum + points, 0),
          right: counted.filter(({ points }) => points > 0).length,
          lastPoints:
            phase === 'reveal' ? (player.answers[questionIndex]?.points ?? 0) : null,
        };
      })
      .sort((a, b) => b.points - a.points),
    words:
      phase === 'finished'
        ? room.questions.map(({ answer, choices, word, wordId }, index) => ({
            wordId,
            word,
            translation: choices[answer],
            isRight: (me.answers[index]?.points ?? 0) > 0,
          }))
        : null,
  };
}

function hostOf(room: Room) {
  return room.players.find(({ id }) => id === room.hostId);
}

function showQuestion(room: Room, index: number, now: number) {
  room.phase = 'question';
  room.questionIndex = index;
  room.phaseEndsAt = now + questionMs;
  for (const player of room.players) player.shownAt = null;
}
