import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { DataSource } from 'typeorm';
import { AnswerReviewDto, LearnerSettingsDto, SaveProgressDto } from './dtos/learning.dto';
import { LearnerSettings } from './entities/learner-settings.entity';
import { UserWordProgress } from './entities/user-word-progress.entity';
import { WordListItem } from './entities/word-list-item.entity';
import { WordList } from './entities/word-list.entity';
import { LearningService } from './learning.service';

/** A data source that has the given rows for each entity. */
function setup(rows: Map<unknown, object[]>) {
  const upsert = jest.fn();
  const find = jest.fn(async (entity: unknown, _options: unknown) => rows.get(entity) ?? []);
  const dataSource = {
    getRepository: (entity: unknown) => ({
      find: (options: unknown) => find(entity, options),
      findOne: async () => rows.get(entity)?.[0] ?? null,
      findOneBy: async () => rows.get(entity)?.[0] ?? null,
      create: (row: object) => row,
      save: async (row: object) => row,
      upsert,
    }),
  };
  return { find, upsert, service: new LearningService(dataSource as unknown as DataSource) };
}

const word = { id: 5, value: 'silk' };

describe('LearningService lists', () => {
  it('names the word in each progress row, for the signed-in person only', async () => {
    const { find, service } = setup(
      new Map([[UserWordProgress, [{ userId: 7, wordId: 5, status: 'new', word }]]]),
    );
    await expect(service.listProgress(7)).resolves.toEqual([
      { userId: 7, wordId: 5, status: 'new', word: 'silk' },
    ]);
    expect(find).toHaveBeenCalledWith(
      UserWordProgress,
      expect.objectContaining({ where: { userId: 7 } }),
    );
  });

  it('names the word in each word list row', async () => {
    const { service } = setup(
      new Map<unknown, object[]>([
        [WordList, [{ id: 3 }]],
        [WordListItem, [{ wordListId: 3, wordId: 5, position: 1, word }]],
      ]),
    );
    await expect(service.listWordListItems(7, 3)).resolves.toEqual([
      { wordListId: 3, wordId: 5, position: 1, word: 'silk' },
    ]);
  });

  it('does not show the words of a list that is not theirs', async () => {
    const { find, service } = setup(new Map());
    await expect(service.listWordListItems(7, 3)).rejects.toMatchObject({ status: 404 });
    expect(find).not.toHaveBeenCalled();
  });
});

describe('LearningService saveProgress', () => {
  it('adds a word as new', async () => {
    const { service } = setup(new Map());
    await expect(service.saveProgress(7, 5)).resolves.toEqual({
      userId: 7,
      wordId: 5,
      status: 'new',
    });
  });

  it('leaves a word that is already there as it is', async () => {
    const row = { userId: 7, wordId: 5, status: 'mastered', reviewStep: 2 };
    const { service } = setup(new Map([[UserWordProgress, [row]]]));
    await expect(service.saveProgress(7, 5)).resolves.toEqual(row);
  });
});

describe('Learning requests', () => {
  const check = (type: new () => object, body: object) =>
    validate(plainToInstance(type, body), { whitelist: true, forbidNonWhitelisted: true });

  it('refuses a status chosen by the learner', async () => {
    await expect(check(SaveProgressDto, { wordId: 5 })).resolves.toEqual([]);
    const [error] = await check(SaveProgressDto, { wordId: 5, status: 'mastered' });
    expect(error.property).toBe('status');
  });

  it('refuses an answer that says itself that it is right', async () => {
    await expect(check(AnswerReviewDto, { wordId: 5, answer: 'non' })).resolves.toEqual([]);
    const [error] = await check(AnswerReviewDto, { wordId: 5, answer: 'non', isCorrect: true });
    expect(error.property).toBe('isCorrect');
  });
});

describe('LearningService settings', () => {
  it('has nothing chosen before the first change', async () => {
    const { service } = setup(new Map());
    await expect(service.getSettings(7)).resolves.toEqual({ dailyGoal: null, level: null });
  });

  it('changes only what is given', async () => {
    const { service, upsert } = setup(
      new Map([[LearnerSettings, [{ userId: 7, dailyGoal: 10, level: 'b1' }]]]),
    );
    await expect(service.saveSettings(7, { dailyGoal: 10 })).resolves.toEqual({
      dailyGoal: 10,
      level: 'b1',
    });
    expect(upsert).toHaveBeenCalledWith({ userId: 7, dailyGoal: 10 }, ['userId']);
    await service.saveSettings(7, {});
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it.each([{ dailyGoal: 7 }, { dailyGoal: '10' }, { level: 'd1' }])('refuses %j', async (body) => {
    expect(await validate(plainToInstance(LearnerSettingsDto, body))).not.toHaveLength(0);
  });
});
