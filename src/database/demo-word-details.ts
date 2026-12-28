import type { DeepPartial, EntityManager, EntityTarget, FindOptionsWhere } from 'typeorm';
import { ThesaurusRelationType } from '../core/database/enums';
import { normalizeValue } from '../core/database/normalize-value';
import { Collocation } from '../features/dictionary/entities/collocation.entity';
import { Meaning } from '../features/dictionary/entities/meaning.entity';
import { MeaningDomain } from '../features/dictionary/entities/meaning-domain.entity';
import { MeaningPhrase } from '../features/dictionary/entities/meaning-phrase.entity';
import { MeaningProperty } from '../features/dictionary/entities/meaning-property.entity';
import { MeaningRelation } from '../features/dictionary/entities/meaning-relation.entity';
import { Word } from '../features/dictionary/entities/word.entity';
import { Domain } from '../features/language/entities/domain.entity';
import { PosPropertyCategory } from '../features/language/entities/pos-property-category.entity';
import { Property } from '../features/language/entities/property.entity';
import { PropertyCategory } from '../features/language/entities/property-category.entity';
import { RelationRule } from '../features/language/entities/relation-rule.entity';
import { demoWordDetails } from './demo-word-details-data';

/** Fills every diagram table around the starter words. Safe to run again. */
export async function seedDemoWordDetails(
  manager: EntityManager,
  languageId: number,
  words: readonly Word[],
): Promise<void> {
  const ensure = async <T extends object>(
    entity: EntityTarget<T>,
    key: FindOptionsWhere<T>,
    rest: DeepPartial<T> = {} as DeepPartial<T>,
  ): Promise<T> => {
    const repository = manager.getRepository(entity);
    return (
      (await repository.findOneBy(key)) ??
      repository.save(
        repository.create({ ...(key as DeepPartial<T>), ...rest }),
      )
    );
  };
  const firstMeaning = (wordId: number) =>
    manager.getRepository(Meaning).findOneByOrFail({ wordId, position: 1 });

  for (const word of words) {
    const details = demoWordDetails[word.value];
    if (!details) continue;
    const meaningId = (await firstMeaning(word.id)).id;

    const [domainTitle, parentTitle] = details.domain;
    const parent = parentTitle
      ? await ensure(Domain, { languageId, title: parentTitle })
      : null;
    const domain = await ensure(
      Domain,
      { languageId, title: domainTitle },
      { parentId: parent?.id ?? null },
    );
    await ensure(MeaningDomain, { meaningId, domainId: domain.id });

    const [categoryTitle, propertyValue] = details.property;
    const category = await ensure(
      PropertyCategory,
      { languageId, title: categoryTitle },
      { isMutuallyExclusive: true },
    );
    await ensure(PosPropertyCategory, {
      partOfSpeechId: word.partOfSpeechId,
      propertyCategoryId: category.id,
    });
    const property = await ensure(Property, {
      categoryId: category.id,
      value: propertyValue,
    });
    await ensure(MeaningProperty, { meaningId, propertyId: property.id });

    for (const [index, value] of details.collocations.entries()) {
      await ensure(
        Collocation,
        { meaningId, value },
        { normalizedValue: normalizeValue(value), position: index + 1 },
      );
    }
    if (details.phrase) {
      const [value, notes] = details.phrase;
      await ensure(
        MeaningPhrase,
        { meaningId, value },
        { normalizedValue: normalizeValue(value), notes },
      );
    }
    if (details.relation) {
      const [relation, targetValue] = details.relation;
      const relationType = ThesaurusRelationType[relation];
      const target = await manager.getRepository(Word).findOneByOrFail({
        dictionaryId: word.dictionaryId,
        value: targetValue,
      });
      await ensure(RelationRule, {
        languageId,
        sourcePartOfSpeechId: word.partOfSpeechId,
        targetPartOfSpeechId: target.partOfSpeechId,
        relationType,
      });
      await ensure(MeaningRelation, {
        sourceMeaningId: meaningId,
        targetMeaningId: (await firstMeaning(target.id)).id,
        relationType,
      });
    }
  }
}
