import { buildQuestions } from './questions';
import {
  answerQuestion,
  awayMs,
  createRoom,
  joinRoom,
  leaveRoom,
  maxPlayers,
  questionMs,
  revealMs,
  Room,
  startGame,
  viewRoom,
  visit,
} from './room';

const ada = { id: 1, username: 'ada' };
const bob = { id: 2, username: 'bob' };
const questions = ['book', 'dog'].map((word, index) => ({
  wordId: index + 1,
  word,
  choices: ['a', 'b', 'c', 'd'],
  answer: 1,
}));

function startedRoom() {
  const room = createRoom('ABCDE', null, ada, 0);
  joinRoom(room, bob, 0);
  startGame(room, 1, questions, 0);
  visit(room, 1, 0);
  visit(room, 2, 0);
  return room;
}

const points = (room: Room, userId: number, now: number) =>
  Object.fromEntries(viewRoom(room, userId, now).players.map((player) => [player.username, player.points]));

describe('a game with friends', () => {
  it('goes from the first question to the result', () => {
    const room = startedRoom();
    answerQuestion(room, 1, 0, 1, 0);
    expect(room.phase).toBe('question');
    answerQuestion(room, 2, 0, 3, 100);
    expect(room.phase).toBe('reveal');
    visit(room, 1, 100 + revealMs);
    expect(viewRoom(room, 1, 100 + revealMs)).toMatchObject({ phase: 'question', questionIndex: 1 });
    // Nobody answers the second question, but everybody is still there.
    for (let now = 4000; now <= 4000 + questionMs; now += 1000) {
      visit(room, 1, now);
      visit(room, 2, now);
    }
    expect(room.phase).toBe('reveal');
    visit(room, 1, room.phaseEndsAt);
    const result = viewRoom(room, 1, room.phaseEndsAt);
    expect(result.phase).toBe('finished');
    expect(result.players[0]).toMatchObject({ username: 'ada', points: 150, right: 1 });
    expect(result.words?.map(({ isRight }) => isRight)).toEqual([true, false]);
  });

  it('keeps the answer and the new points secret until the reveal', () => {
    const room = startedRoom();
    answerQuestion(room, 1, 0, 1, 0);
    const seen = viewRoom(room, 2, 0);
    expect(seen.question).toMatchObject({ answer: null, myChoice: null });
    expect(seen.players.map((player) => player.points)).toEqual([0, 0]);
    expect(seen.players.find(({ id }) => id === 1)?.hasAnswered).toBe(true);
    answerQuestion(room, 2, 0, 1, 0);
    expect(viewRoom(room, 2, 0).question?.answer).toBe(1);
  });

  it('counts speed from when the player saw the question', () => {
    const room = createRoom('ABCDE', null, ada, 0);
    joinRoom(room, bob, 0);
    startGame(room, 1, questions, 0);
    visit(room, 1, 0);
    visit(room, 2, 3000);
    answerQuestion(room, 1, 0, 1, 3000);
    answerQuestion(room, 2, 0, 1, 3000);
    expect(points(room, 1, 3000)).toEqual({ ada: 140, bob: 150 });
  });

  it('counts only the first answer and refuses a late one', () => {
    const room = startedRoom();
    answerQuestion(room, 1, 0, 0, 0);
    answerQuestion(room, 1, 0, 1, 10);
    answerQuestion(room, 2, 0, 0, 10);
    expect(points(room, 1, 10)).toEqual({ ada: 0, bob: 0 });
    expect(() => answerQuestion(room, 2, 0, 1, 20)).toThrow('late');
    expect(() => answerQuestion(room, 2, 1, 1, 20)).toThrow('late');
  });

  it('does not wait for someone who went away', () => {
    const room = startedRoom();
    visit(room, 1, awayMs + 1);
    answerQuestion(room, 1, 0, 1, awayMs + 1);
    expect(room.phase).toBe('reveal');
  });

  it('gives the room to someone else when the host is gone', () => {
    const left = createRoom('ABCDE', null, ada, 0);
    joinRoom(left, bob, 0);
    leaveRoom(left, 1);
    expect(left.hostId).toBe(2);

    const away = createRoom('ABCDE', null, ada, 0);
    joinRoom(away, bob, 0);
    visit(away, 2, awayMs + 1);
    expect(away.hostId).toBe(2);
  });

  it('lets only the host start, and nobody new join a running game', () => {
    const room = createRoom('ABCDE', null, ada, 0);
    joinRoom(room, bob, 0);
    expect(() => startGame(room, 2, questions, 0)).toThrow('notHost');
    startGame(room, 1, questions, 0);
    expect(() => joinRoom(room, { id: 3, username: 'eve' }, 0)).toThrow('started');
    expect(() => joinRoom(room, bob, 0)).not.toThrow();
    expect(() => viewRoom(room, 3, 0)).toThrow('notPlayer');
  });

  it('has a limited number of places', () => {
    const room = createRoom('ABCDE', null, ada, 0);
    for (let id = 2; id <= maxPlayers; id += 1) joinRoom(room, { id, username: `u${id}` }, 0);
    expect(() => joinRoom(room, { id: 99, username: 'late' }, 0)).toThrow('full');
  });

  it('starts from zero when the same players play again', () => {
    const room = startedRoom();
    answerQuestion(room, 1, 0, 1, 0);
    room.phase = 'finished';
    startGame(room, 1, questions, 50);
    expect(points(room, 1, 50)).toEqual({ ada: 0, bob: 0 });
    expect(room.round).toBe(2);
  });
});

describe('the questions of a game', () => {
  const word = (id: number, value: string, ...translations: string[]) => ({ id, value, translations });

  it('never offers a second right answer', () => {
    const words = [
      word(1, 'big', 'katta', 'yirik'),
      word(2, 'large', 'yirik', 'katta'),
      word(3, 'great', 'Katta'),
      word(4, 'dog', 'it'),
      word(5, 'cat', 'mushuk'),
      word(6, 'milk', 'sut'),
      word(7, 'empty'),
    ];
    for (let run = 0; run < 50; run += 1) {
      const big = buildQuestions(words, 10).find(({ word: value }) => value === 'big')!;
      expect(big.choices[big.answer]).toBe('katta');
      expect([...big.choices].sort()).toEqual(['it', 'katta', 'mushuk', 'sut']);
    }
  });

  it('asks about a word once and needs four answers', () => {
    const words = [word(1, 'dog', 'it'), word(2, 'Dog', 'kuchuk'), word(3, 'cat', 'mushuk'), word(4, 'milk', 'sut')];
    expect(buildQuestions(words, 10)).toEqual([]);
    expect(buildQuestions([...words, word(5, 'book', 'kitob')], 2)).toHaveLength(2);
  });
});
