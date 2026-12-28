import { ConflictException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { UserWordProgress } from '../learning/entities/user-word-progress.entity';
import { DictionaryService } from './dictionary.service';
import { Meaning } from './entities/meaning.entity';
import { MeaningRelation } from './entities/meaning-relation.entity';
import { Word } from './entities/word.entity';

/** A data source where only the listed entities have rows for the word. */
function setup(withRows: unknown[]) {
  const word = { id: 1, dictionaryId: 1, partOfSpeechId: 4, value: 'book' };
  const save = jest.fn(async (item: unknown) => item);
  const existsBy = jest.fn(async (entity: unknown) =>
    withRows.includes(entity),
  );
  const manager = {
    existsBy,
    find: jest.fn(async () => [{ id: 7 }]),
    delete: jest.fn(async (_entity: unknown, _where: unknown) => undefined),
  };
  const dataSource = {
    manager,
    transaction: (work: (value: typeof manager) => Promise<void>) =>
      work(manager),
    getRepository: (entity: unknown) => ({
      save,
      existsBy: () => existsBy(entity),
      createQueryBuilder: () => ({
        where: () => ({ getOne: async () => ({ ...word }) }),
      }),
    }),
  };
  return {
    manager,
    save,
    service: new DictionaryService(dataSource as unknown as DataSource),
  };
}

describe('DictionaryService word editing', () => {
  it('corrects the part of speech of a word that has meanings', async () => {
    const { save, service } = setup([Meaning]);
    await service.updateWord(1, { partOfSpeechId: 1 });
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ partOfSpeechId: 1 }),
    );
  });

  it('keeps the part of speech while related words depend on it', async () => {
    const { save, service } = setup([MeaningRelation]);
    await expect(
      service.updateWord(1, { partOfSpeechId: 1 }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(save).not.toHaveBeenCalled();
  });

  it('does not move a word with meanings to another dictionary', async () => {
    const { service } = setup([Meaning]);
    await expect(
      service.updateWord(1, { dictionaryId: 2 }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('deletes a word after its content', async () => {
    const { manager, service } = setup([]);
    await service.deleteWord(1);
    const deleted = manager.delete.mock.calls.map(([entity]) => entity);
    expect(deleted.indexOf(Meaning)).toBeGreaterThan(
      deleted.lastIndexOf(MeaningRelation),
    );
    expect(deleted.at(-1)).toBe(Word);
  });

  it('refuses to delete a word that learners use', async () => {
    const { manager, service } = setup([UserWordProgress]);
    await expect(service.deleteWord(1)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(manager.delete).not.toHaveBeenCalled();
  });
});
