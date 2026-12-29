import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module';
import { applyWordContent } from './word-content';

async function run() {
  process.env.TYPEORM_SYNCHRONIZE = 'false';
  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    const result = await app
      .get(DataSource)
      .transaction((manager) => applyWordContent(manager));
    console.info(
      `Dictionary content: ${result.added} words added, ${result.updated} updated, ${result.unchanged} already up to date.`,
    );
    for (const note of result.skipped) console.info(`Kept as it was: ${note}`);
  } finally {
    await app.close();
  }
}

run().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
