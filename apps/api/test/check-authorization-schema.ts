import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { parse } from 'dotenv';
import { Client } from 'pg';
import { DataSource } from 'typeorm';
import { SnakeNamingStrategy } from '../src/database/naming-strategies/snake-naming.strategy';

async function check() {
  const env = parse(readFileSync(resolve(__dirname, '../.env.testing')));
  const options = {
    host: env.DATABASE_HOST,
    port: Number(env.DATABASE_PORT || 5432),
    user: env.DATABASE_USERNAME,
    password: env.DATABASE_PASSWORD,
  };
  const connection = new Client({ ...options, database: 'postgres' });
  const database = `codex_auth_schema_${process.pid}_${Date.now()}`;
  let db: DataSource | undefined;
  const previousDatabaseName = process.env.DATABASE_NAME;
  await connection.connect();
  try {
    await connection.query(`CREATE DATABASE "${database}"`);
    db = new DataSource({
      type: 'postgres',
      ...options,
      username: options.user,
      database,
      entities: [resolve(__dirname, '../src/**/*.entity.ts')],
      migrations: [resolve(__dirname, '../src/database/migrations/*.ts')],
      namingStrategy: new SnakeNamingStrategy(),
      synchronize: false,
      logging: false,
    });
    await db.initialize();
    // Existing generated-column migrations read this variable when writing TypeORM metadata.
    process.env.DATABASE_NAME = database;
    const applied = await db.runMigrations();
    console.log(
      `Applied ${applied.length} migrations to an isolated empty database.`,
    );
    const diff = await db.driver.createSchemaBuilder().log();
    const queries = diff.upQueries.map((query) => query.query);
    console.log(`Pending schema queries after migration: ${queries.length}`);
    for (const query of queries) console.log(query);
    if (queries.length) process.exitCode = 1;
    else {
      const generated = spawnSync(
        process.execPath,
        [
          '-r',
          'ts-node/register/transpile-only',
          require.resolve('typeorm/cli.js'),
          'migration:generate',
          'src/database/migrations/AuthorizationSchemaCheck',
          '--check',
          '--dryrun',
          '-d',
          'src/database/data-source.ts',
        ],
        {
          cwd: resolve(__dirname, '..'),
          encoding: 'utf8',
          env: {
            ...process.env,
            NODE_ENV: 'production',
            DATABASE_HOST: options.host,
            DATABASE_PORT: String(options.port),
            DATABASE_USERNAME: options.user,
            DATABASE_PASSWORD: options.password,
            DATABASE_NAME: database,
            DATABASE_SSL_ENABLED: env.DATABASE_SSL_ENABLED || 'false',
          },
        },
      );
      console.log(generated.stdout.trim());
      if (generated.status !== 0) {
        console.error(generated.stderr.trim());
        process.exitCode = 1;
      }
    }
  } finally {
    if (previousDatabaseName === undefined) delete process.env.DATABASE_NAME;
    else process.env.DATABASE_NAME = previousDatabaseName;
    if (db?.isInitialized) await db.destroy();
    await connection.query(
      `DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`,
    );
    await connection.end();
  }
}
check().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
