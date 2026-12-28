import { EntityManager, Repository } from 'typeorm';
import { CefrLevel } from '../core/database/enums';
import { additionalVocabulary } from './demo-vocabulary-data';
import type { VocabularyLevel } from './demo-vocabulary-data';
import { seedDemoWordDetails } from './demo-word-details';
import { applyWordContent } from './word-content';
import { normalizeValue } from '../core/database/normalize-value';
import { Dictionary } from '../features/dictionary/entities/dictionary.entity';
import { Example } from '../features/dictionary/entities/example.entity';
import { Meaning } from '../features/dictionary/entities/meaning.entity';
import { Pronunciation } from '../features/dictionary/entities/pronunciation.entity';
import { Translation } from '../features/dictionary/entities/translation.entity';
import { Word } from '../features/dictionary/entities/word.entity';
import { Permission } from '../features/auth/entities/permission.entity';
import { Role } from '../features/auth/entities/role.entity';
import { RolePermission } from '../features/auth/entities/role-permission.entity';
import { requiredPermissions, superAdminOnlyPermissions } from '../features/auth/required-permissions';
import { SUPER_ADMIN_ROLE } from '../features/admin/admin-roles';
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

// Administrative data is never readable by learners, even via "get-all".
const adminOnlyResources = new Set([
  'user',
  'role',
  'permission',
  'audit-log',
  'setting',
  'admin-panel',
  'admin',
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

/** Creates the Learner, Administrator and Super Admin roles with their permissions. */
export async function seedRoles(manager: EntityManager) {
  const roles = manager.getRepository(Role);
  const permissions = manager.getRepository(Permission);
  const rolePermissions = manager.getRepository(RolePermission);

  const learnerRole = await ensureRole(roles, 'Learner', 'Access for learners');
  const adminRole = await ensureRole(
    roles,
    'Administrator',
    'Full access to the content and the learners',
  );
  const superAdminRole = await ensureRole(
    roles,
    SUPER_ADMIN_ROLE,
    'Complete system-level access',
  );
  const permissionMap = new Map<string, Permission>();

  for (const [resource, action] of [
    ...requiredPermissions,
    ...superAdminOnlyPermissions,
  ]) {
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
    if (adminOnlyResources.has(resource)) {
      // Also revokes grants made by earlier versions of this seed.
      await rolePermissions.delete({
        roleId: learnerRole.id,
        permissionId: permission.id,
      });
    } else if (
      action === 'get-all' ||
      learnerPermissionKeys.has(key) ||
      (action === 'get-by-id' && learnerReadResources.has(resource))
    ) {
      await ensureRolePermission(rolePermissions, learnerRole.id, permission.id);
    }
  }

  for (const permission of permissionMap.values()) {
    await ensureRolePermission(rolePermissions, superAdminRole.id, permission.id);
  }
  return { learnerRole, adminRole, superAdminRole };
}

/** Writes the six English to Uzbek dictionaries. Existing starter words are reset. */
export async function seedDictionary(manager: EntityManager) {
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
  for (const title of ['noun', 'verb', 'adjective', 'unknown']) {
    const partOfSpeech = await ensurePartOfSpeech(
      partOfSpeechRepository,
      english.id,
      title,
    );
    partOfSpeechIds.set(title, partOfSpeech.id);
  }

  const dictionaryRepository = manager.getRepository(Dictionary);
  const dictionaryByLevel = new Map<CefrLevel, Dictionary>();
  for (const level of Object.values(CefrLevel)) {
    dictionaryByLevel.set(
      level,
      await ensureDictionary(
        dictionaryRepository,
        english.id,
        uzbek.id,
        level,
      ),
    );
  }
  const pronunciationCategory = await ensurePronunciationCategory(
    manager.getRepository(PronunciationCategory),
    english.id,
  );
  const wordRepository = manager.getRepository(Word);
  const meaningRepository = manager.getRepository(Meaning);
  const translationRepository = manager.getRepository(Translation);
  const exampleRepository = manager.getRepository(Example);
  const pronunciationRepository = manager.getRepository(Pronunciation);
  const starterWords: Word[] = [];
  const levelByKey: Record<VocabularyLevel, CefrLevel> = {
    a1: CefrLevel.a1,
    a2: CefrLevel.a2,
    b1: CefrLevel.b1,
    b2: CefrLevel.b2,
    c1: CefrLevel.c1,
    c2: CefrLevel.c2,
  };
  const vocabularyToSeed = [
    ...demoVocabulary,
    ...additionalVocabulary.map((item) => ({
      value: item.word,
      partOfSpeech: 'unknown',
      translation: item.translation,
      meaning: item.translation,
      cefrLevel: levelByKey[item.level],
      example: null,
      pronunciation: item.pronunciation,
    })),
  ];
  for (const [index, item] of vocabularyToSeed.entries()) {
    const dictionary = dictionaryByLevel.get(item.cefrLevel);
    if (!dictionary) {
      throw new Error(`Missing demo dictionary for ${item.cefrLevel}.`);
    }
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
    if (index < demoVocabulary.length) {
      starterWords.push(word);
    }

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
    if (item.example) {
      await ensureExample(exampleRepository, meaning.id, item.example);
    }
    if (item.pronunciation) {
      await ensurePronunciation(
        pronunciationRepository,
        word.id,
        pronunciationCategory.id,
        item.pronunciation,
      );
    }

  }

  await seedDemoWordDetails(manager, english.id, starterWords);
  await applyWordContent(manager);

  for (const dictionary of dictionaryByLevel.values()) {
    dictionary.wordCount = await wordRepository.count({
      where: { dictionaryId: dictionary.id },
    });
    await dictionaryRepository.save(dictionary);
  }
  return { starterWords, dictionaryByLevel };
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
  level: CefrLevel,
): Promise<Dictionary> {
  const title = `English — Uzbek ${level.toUpperCase()}`;
  let dictionary = await repository.findOneBy({ title });
  if (level === CefrLevel.a1) {
    const legacyDictionary = await repository.findOneBy({
      title: 'English — Uzbek',
    });
    if (
      dictionary &&
      legacyDictionary &&
      dictionary.id !== legacyDictionary.id
    ) {
      throw new Error(
        'Both legacy and A1 demo dictionaries exist; refusing to orphan existing words.',
      );
    }
    if (!dictionary && legacyDictionary) {
      dictionary = legacyDictionary;
    }
  }

  if (!dictionary) {
    dictionary = repository.create({
      title,
      description:
        'Temporary CEFR demo vocabulary; levels and machine translations are unverified.',
      sourceLanguageId,
      targetLanguageId,
      wordCount: 0,
      isActive: true,
    });
  } else {
    Object.assign(dictionary, {
      title,
      description:
        'Temporary CEFR demo vocabulary; levels and machine translations are unverified.',
      sourceLanguageId,
      targetLanguageId,
      isActive: true,
    });
  }
  return repository.save(dictionary);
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
  let word = await repository.findOneBy({
    dictionaryId,
    normalizedValue: normalizeValue(value),
  });
  if (!word) {
    word = repository.create({
      dictionaryId,
      partOfSpeechId,
      value,
      normalizedValue: normalizeValue(value),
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
      normalizedValue: normalizeValue(value),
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
      normalizedValue: normalizeValue(value),
      notes: null,
      position: 1,
    });
  } else {
    Object.assign(translation, { dictionaryId, value, normalizedValue: normalizeValue(value) });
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
