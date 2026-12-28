import { NestFactory } from '@nestjs/core';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { AppModule } from '../app.module';
import { Gender, CefrLevel, LearningStatus } from '../core/database/enums';
import { Word } from '../features/dictionary/entities/word.entity';
import { User } from '../features/auth/entities/user.entity';
import { UserRole } from '../features/auth/entities/user-role.entity';
import { hashPassword } from '../features/auth/user/password';
import { UserWordProgress } from '../features/learning/entities/user-word-progress.entity';
import { WordList } from '../features/learning/entities/word-list.entity';
import { WordListCategory } from '../features/learning/entities/word-list-category.entity';
import { WordListItem } from '../features/learning/entities/word-list-item.entity';
import { seedDictionary, seedRoles } from './starter-data';

async function seedDemo() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo accounts with a default password cannot be seeded in production.');
  }

  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    const dataSource = app.get(DataSource);
    await dataSource.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const userRoles = manager.getRepository(UserRole);

      const [learnerUser, adminUser, superAdminUser] = await Promise.all([
        ensureUser(users, {
          username: 'user',
          firstName: 'Demo',
          lastName: 'User',
          phoneNumber: '+998900000001',
        }),
        ensureUser(users, {
          username: 'admin',
          firstName: 'Demo',
          lastName: 'Admin',
          phoneNumber: '+998900000002',
        }),
        ensureUser(users, {
          username: 'superadmin',
          firstName: 'Demo',
          lastName: 'Super Admin',
          phoneNumber: '+998900000003',
        }),
      ]);

      const { learnerRole, adminRole, superAdminRole } = await seedRoles(manager);
      await ensureUserRole(userRoles, learnerUser.id, learnerRole.id);
      await ensureUserRole(userRoles, adminUser.id, adminRole.id);
      await ensureUserRole(userRoles, superAdminUser.id, superAdminRole.id);

      const { starterWords, dictionaryByLevel } = await seedDictionary(manager);
      const statuses = [
        LearningStatus.mastered,
        LearningStatus.learning,
        LearningStatus.mastered,
        LearningStatus.new,
        LearningStatus.learning,
        LearningStatus.mastered,
      ];

      for (const [index, word] of starterWords.entries()) {
        await ensureProgress(
          manager.getRepository(UserWordProgress),
          learnerUser.id,
          word.id,
          statuses[index % statuses.length],
        );
        await ensureProgress(
          manager.getRepository(UserWordProgress),
          adminUser.id,
          word.id,
          index < 2 ? statuses[index] : LearningStatus.new,
        );
      }

      const a1Dictionary = dictionaryByLevel.get(CefrLevel.a1);
      if (!a1Dictionary) {
        throw new Error('Missing A1 demo dictionary.');
      }
      // Word lists live in the A1 dictionary, so only A1 words may go in them.
      const a1StarterWords = starterWords.filter(
        (word) => word.dictionaryId === a1Dictionary.id,
      );
      for (const [userIndex, user] of [learnerUser, adminUser].entries()) {
        await ensureUserWordLists(
          manager,
          user.id,
          a1Dictionary.id,
          a1StarterWords,
          userIndex,
        );
      }
    });

    console.info('Demo accounts and 1,008 words across six CEFR dictionaries are ready.');
    console.info('Logins: user / 123, admin / 123, superadmin / 123.');
  } finally {
    await app.close();
  }
}

async function ensureUser(
  repository: Repository<User>,
  details: {
    username: string;
    firstName: string;
    lastName: string;
    phoneNumber: string;
  },
): Promise<User> {
  let user = await repository.findOneBy({ username: details.username });
  const password = await hashPassword('123');
  if (!user) {
    user = repository.create({
      ...details,
      profileImage: null,
      gender: Gender.male,
      birthDate: '2000-01-01',
      password,
    });
  } else {
    Object.assign(user, details, { password });
  }
  return repository.save(user);
}

async function ensureUserRole(
  repository: Repository<UserRole>,
  userId: number,
  roleId: number,
): Promise<void> {
  if (!(await repository.existsBy({ userId, roleId }))) {
    await repository.save(repository.create({ userId, roleId }));
  }
}

async function ensureProgress(
  repository: Repository<UserWordProgress>,
  userId: number,
  wordId: number,
  status: LearningStatus,
): Promise<void> {
  let item = await repository.findOneBy({ userId, wordId });
  if (!item) {
    item = repository.create({ userId, wordId, status });
  } else {
    item.status = status;
  }
  await repository.save(item);
}

async function ensureUserWordLists(
  manager: EntityManager,
  userId: number,
  dictionaryId: number,
  words: Word[],
  userIndex: number,
): Promise<void> {
  const categoryRepository = manager.getRepository(WordListCategory);
  let category = await categoryRepository.findOneBy({
    userId,
    dictionaryId,
    title: 'Everyday English',
  });
  if (!category) {
    category = categoryRepository.create({
      userId,
      dictionaryId,
      parentId: null,
      title: 'Everyday English',
      description: 'Useful words for daily conversations',
      listCount: 2,
      wordCount: 6,
      position: 1,
    });
  } else {
    Object.assign(category, { listCount: 2, wordCount: 6 });
  }
  category = await categoryRepository.save(category);

  const listRepository = manager.getRepository(WordList);
  const itemRepository = manager.getRepository(WordListItem);
  const listNames = ['Daily essentials', 'At the café'];
  for (const [index, title] of listNames.entries()) {
    let list = await listRepository.findOneBy({ categoryId: category.id, title });
    if (!list) {
      list = listRepository.create({
        categoryId: category.id,
        title,
        description:
          index === 0
            ? 'Words to use every day'
            : 'A starter list for everyday conversations',
        wordCount: 3,
        position: index + 1,
      });
    } else {
      list.wordCount = 3;
    }
    list = await listRepository.save(list);

    const startIndex = userIndex === 0 ? index * 3 : 0;
    for (const [position, word] of words.slice(startIndex, startIndex + 3).entries()) {
      let item = await itemRepository.findOneBy({
        wordListId: list.id,
        wordId: word.id,
      });
      if (!item) {
        item = itemRepository.create({
          wordListId: list.id,
          wordId: word.id,
          position: position + 1,
        });
        await itemRepository.save(item);
      }
    }
  }
}

seedDemo().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
