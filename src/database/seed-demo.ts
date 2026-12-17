import { NestFactory } from '@nestjs/core';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { AppModule } from '../app.module';
import { Gender, CefrLevel, LearningStatus } from '../core/database/enums';
import { Dictionary } from '../features/dictionary/entities/dictionary.entity';
import { Example } from '../features/dictionary/entities/example.entity';
import { Meaning } from '../features/dictionary/entities/meaning.entity';
import { Pronunciation } from '../features/dictionary/entities/pronunciation.entity';
import { Translation } from '../features/dictionary/entities/translation.entity';
import { Word } from '../features/dictionary/entities/word.entity';
import { User } from '../features/auth/entities/user.entity';
import { Permission } from '../features/auth/entities/permission.entity';
import { Role } from '../features/auth/entities/role.entity';
import { RolePermission } from '../features/auth/entities/role-permission.entity';
import { UserRole } from '../features/auth/entities/user-role.entity';
import { hashPassword } from '../features/auth/user/password';
import { requiredPermissions } from '../features/auth/required-permissions';
import { UserWordProgress } from '../features/learning/entities/user-word-progress.entity';
import { WordList } from '../features/learning/entities/word-list.entity';
import { WordListCategory } from '../features/learning/entities/word-list-category.entity';
import { WordListItem } from '../features/learning/entities/word-list-item.entity';
import { Language } from '../features/language/entities/language.entity';
import { PartOfSpeech } from '../features/language/entities/part-of-speech.entity';
import { PronunciationCategory } from '../features/language/entities/pronunciation-category.entity';

const demoVocabulary = [
  {
    value: 'apple',
    partOfSpeech: 'noun',
    translation: 'olma',
    meaning: 'a round fruit with red or green skin',
    example: 'I eat an apple every day.',
    pronunciation: '/ˈæp.əl/',
    cefrLevel: CefrLevel.a1,
  },
  {
    value: 'book',
    partOfSpeech: 'noun',
    translation: 'kitob',
    meaning: 'a set of pages with written or printed information',
    example: 'This book is very interesting.',
    pronunciation: '/bʊk/',
    cefrLevel: CefrLevel.a1,
  },
  {
    value: 'bright',
    partOfSpeech: 'adjective',
    translation: 'yorqin',
    meaning: 'giving out or reflecting much light',
    example: 'She has a bright smile.',
    pronunciation: '/braɪt/',
    cefrLevel: CefrLevel.a2,
  },
  {
    value: 'friend',
    partOfSpeech: 'noun',
    translation: 'do‘st',
    meaning: 'a person you know well and like',
    example: 'My friend lives nearby.',
    pronunciation: '/frend/',
    cefrLevel: CefrLevel.a1,
  },
  {
    value: 'learn',
    partOfSpeech: 'verb',
    translation: 'o‘rganmoq',
    meaning: 'to get knowledge or a new skill',
    example: 'We learn English together.',
    pronunciation: '/lɜːn/',
    cefrLevel: CefrLevel.a1,
  },
  {
    value: 'morning',
    partOfSpeech: 'noun',
    translation: 'ertalab',
    meaning: 'the early part of the day',
    example: 'Good morning, everyone!',
    pronunciation: '/ˈmɔː.nɪŋ/',
    cefrLevel: CefrLevel.a1,
  },
  {
    value: 'peaceful',
    partOfSpeech: 'adjective',
    translation: 'tinch',
    meaning: 'quiet and calm',
    example: 'The village is peaceful.',
    pronunciation: '/ˈpiːs.fəl/',
    cefrLevel: CefrLevel.a2,
  },
  {
    value: 'travel',
    partOfSpeech: 'verb',
    translation: 'sayohat qilmoq',
    meaning: 'to go from one place to another',
    example: 'They travel by train.',
    pronunciation: '/ˈtræv.əl/',
    cefrLevel: CefrLevel.a2,
  },
] as const;

const learnerPermissionKeys = new Set([
  'learning-progress:create',
  'learning-progress:update',
  'learning-progress:delete',
  'word-list-category:create',
  'word-list-category:update',
  'word-list-category:delete',
  'word-list:create',
  'word-list:update',
  'word-list:delete',
  'word-list-item:create',
  'word-list-item:update',
  'word-list-item:delete',
]);

const learnerReadResources = new Set([
  'dictionary',
  'word',
  'meaning',
  'translation',
  'example',
  'pronunciation',
  'learning-progress',
  'word-list-category',
  'word-list',
  'word-list-item',
]);

async function seedDemo() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo accounts with a default password cannot be seeded in production.');
  }

  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    const dataSource = app.get(DataSource);
    await dataSource.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const roles = manager.getRepository(Role);
      const permissions = manager.getRepository(Permission);
      const rolePermissions = manager.getRepository(RolePermission);
      const userRoles = manager.getRepository(UserRole);

      const [learnerUser, adminUser] = await Promise.all([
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
      ]);

      const learnerRole = await ensureRole(roles, 'Learner', 'Demo learner access');
      const adminRole = await ensureRole(
        roles,
        'Administrator',
        'Full access for the local demo',
      );
      const permissionMap = new Map<string, Permission>();

      for (const [resource, action] of requiredPermissions) {
        let permission = await permissions.findOneBy({ resource, action });
        if (!permission) {
          permission = await permissions.save(
            permissions.create({ resource, action, description: null }),
          );
        }
        permissionMap.set(`${resource}:${action}`, permission);
      }

      for (const [resource, action] of requiredPermissions) {
        const key = `${resource}:${action}`;
        const permission = permissionMap.get(key);
        if (!permission) {
          throw new Error(`Missing demo permission ${key}.`);
        }
        await ensureRolePermission(rolePermissions, adminRole.id, permission.id);
        if (
          action === 'get-all' ||
          learnerPermissionKeys.has(key) ||
          (action === 'get-by-id' && learnerReadResources.has(resource))
        ) {
          await ensureRolePermission(rolePermissions, learnerRole.id, permission.id);
        }
      }

      await ensureUserRole(userRoles, learnerUser.id, learnerRole.id);
      await ensureUserRole(userRoles, adminUser.id, adminRole.id);

      const english = await ensureLanguage(
        manager.getRepository(Language),
        'English',
        'English',
        'en',
      );
      const uzbek = await ensureLanguage(
        manager.getRepository(Language),
        'Uzbek',
        'O‘zbek tili',
        'uz',
      );
      const partOfSpeechRepository = manager.getRepository(PartOfSpeech);
      const partOfSpeechIds = new Map<string, number>();
      for (const title of ['noun', 'verb', 'adjective']) {
        const partOfSpeech = await ensurePartOfSpeech(
          partOfSpeechRepository,
          english.id,
          title,
        );
        partOfSpeechIds.set(title, partOfSpeech.id);
      }

      const dictionary = await ensureDictionary(
        manager.getRepository(Dictionary),
        english.id,
        uzbek.id,
      );
      const pronunciationCategory = await ensurePronunciationCategory(
        manager.getRepository(PronunciationCategory),
        english.id,
      );
      const wordRepository = manager.getRepository(Word);
      const meaningRepository = manager.getRepository(Meaning);
      const translationRepository = manager.getRepository(Translation);
      const exampleRepository = manager.getRepository(Example);
      const pronunciationRepository = manager.getRepository(Pronunciation);
      const seededWords: Word[] = [];

      for (const [index, item] of demoVocabulary.entries()) {
        const partOfSpeechId = partOfSpeechIds.get(item.partOfSpeech);
        if (!partOfSpeechId) {
          throw new Error(`Missing demo part of speech: ${item.partOfSpeech}.`);
        }
        const word = await ensureWord(
          wordRepository,
          dictionary.id,
          partOfSpeechId,
          item.value,
        );
        seededWords.push(word);

        const meaning = await ensureMeaning(
          meaningRepository,
          word.id,
          item.meaning,
          item.cefrLevel,
        );
        await ensureTranslation(
          translationRepository,
          dictionary.id,
          word.id,
          meaning.id,
          item.translation,
        );
        await ensureExample(exampleRepository, meaning.id, item.example);
        await ensurePronunciation(
          pronunciationRepository,
          word.id,
          pronunciationCategory.id,
          item.pronunciation,
        );

        const statuses = [
          LearningStatus.mastered,
          LearningStatus.learning,
          LearningStatus.mastered,
          LearningStatus.new,
          LearningStatus.learning,
          LearningStatus.mastered,
        ];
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

      dictionary.wordCount = seededWords.length;
      await manager.getRepository(Dictionary).save(dictionary);

      for (const [userIndex, user] of [learnerUser, adminUser].entries()) {
        await ensureUserWordLists(
          manager,
          user.id,
          dictionary.id,
          seededWords,
          userIndex,
        );
      }
    });

    console.info('Demo accounts and vocabulary data are ready.');
    console.info('Logins: user / 123, admin / 123.');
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

async function ensureRole(
  repository: Repository<Role>,
  title: string,
  description: string,
): Promise<Role> {
  let role = await repository.findOneBy({ title });
  if (!role) {
    role = repository.create({ title, description });
  } else {
    role.description = description;
  }
  return repository.save(role);
}

async function ensureRolePermission(
  repository: Repository<RolePermission>,
  roleId: number,
  permissionId: number,
): Promise<void> {
  if (!(await repository.existsBy({ roleId, permissionId }))) {
    await repository.save(repository.create({ roleId, permissionId }));
  }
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

async function ensureLanguage(
  repository: Repository<Language>,
  title: string,
  nativeTitle: string,
  shortCode: string,
): Promise<Language> {
  let language = await repository.findOneBy({ shortCode });
  if (!language) {
    language = repository.create({
      title,
      nativeTitle,
      shortCode,
      isRtl: false,
    });
    return repository.save(language);
  }
  return language;
}

async function ensurePartOfSpeech(
  repository: Repository<PartOfSpeech>,
  languageId: number,
  title: string,
): Promise<PartOfSpeech> {
  let partOfSpeech = await repository.findOneBy({ languageId, title });
  if (!partOfSpeech) {
    partOfSpeech = repository.create({
      languageId,
      title,
      shortTitle: title.slice(0, 3),
      description: null,
      position: 1,
    });
    partOfSpeech = await repository.save(partOfSpeech);
  }
  return partOfSpeech;
}

async function ensureDictionary(
  repository: Repository<Dictionary>,
  sourceLanguageId: number,
  targetLanguageId: number,
): Promise<Dictionary> {
  let dictionary = await repository.findOneBy({ title: 'English — Uzbek' });
  if (!dictionary) {
    dictionary = repository.create({
      title: 'English — Uzbek',
      description: 'Demo vocabulary for English learners',
      sourceLanguageId,
      targetLanguageId,
      wordCount: 0,
      isActive: true,
    });
    dictionary = await repository.save(dictionary);
  }
  return dictionary;
}

async function ensurePronunciationCategory(
  repository: Repository<PronunciationCategory>,
  languageId: number,
): Promise<PronunciationCategory> {
  let category = await repository.findOneBy({ languageId, title: 'IPA' });
  if (!category) {
    category = repository.create({
      languageId,
      title: 'IPA',
      description: 'International Phonetic Alphabet',
      position: 1,
    });
    category = await repository.save(category);
  }
  return category;
}

async function ensureWord(
  repository: Repository<Word>,
  dictionaryId: number,
  partOfSpeechId: number,
  value: string,
): Promise<Word> {
  let word = await repository.findOneBy({ dictionaryId, value });
  if (!word) {
    word = repository.create({
      dictionaryId,
      partOfSpeechId,
      value,
      normalizedValue: value.toLocaleLowerCase(),
    });
  } else {
    word.partOfSpeechId = partOfSpeechId;
  }
  return repository.save(word);
}

async function ensureMeaning(
  repository: Repository<Meaning>,
  wordId: number,
  value: string,
  cefrLevel: CefrLevel,
): Promise<Meaning> {
  let meaning = await repository.findOneBy({ wordId, position: 1 });
  if (!meaning) {
    meaning = repository.create({
      wordId,
      shortValue: value.slice(0, 32),
      value,
      normalizedValue: value.toLocaleLowerCase(),
      notes: null,
      cefrLevel,
      position: 1,
    });
  } else {
    Object.assign(meaning, { value, cefrLevel });
  }
  return repository.save(meaning);
}

async function ensureTranslation(
  repository: Repository<Translation>,
  dictionaryId: number,
  wordId: number,
  meaningId: number,
  value: string,
): Promise<Translation> {
  let translation = await repository.findOneBy({ wordId, meaningId });
  if (!translation) {
    translation = repository.create({
      dictionaryId,
      wordId,
      meaningId,
      value,
      normalizedValue: value.toLocaleLowerCase(),
      notes: null,
      position: 1,
    });
  } else {
    Object.assign(translation, { dictionaryId, value, normalizedValue: value });
  }
  return repository.save(translation);
}

async function ensureExample(
  repository: Repository<Example>,
  meaningId: number,
  value: string,
): Promise<Example> {
  let example = await repository.findOneBy({ meaningId, value });
  if (!example) {
    example = repository.create({ meaningId, value, usage: 'Everyday English' });
    example = await repository.save(example);
  }
  return example;
}

async function ensurePronunciation(
  repository: Repository<Pronunciation>,
  wordId: number,
  categoryId: number,
  value: string,
): Promise<Pronunciation> {
  let pronunciation = await repository.findOneBy({ wordId, categoryId });
  if (!pronunciation) {
    pronunciation = repository.create({
      wordId,
      categoryId,
      value,
      audio: null,
    });
  } else {
    pronunciation.value = value;
  }
  return repository.save(pronunciation);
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
