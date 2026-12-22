import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import * as path from 'path';
import { DataSource } from 'typeorm';

/**
 * End-to-end tests run against the PostgreSQL of DATABASE_URL (.env), but in their own schema, which is created by the
 * real migrations and dropped at the end. Your data (schema public) is never read or changed.
 */
const SCHEMA = 'e2e_test';
process.env.PGOPTIONS = `-c search_path=${SCHEMA}`; // read by the pg driver for every connection made below
process.env.UPLOAD_DIR = mkdtempSync(path.join(tmpdir(), 'inv-e2e-'));

export interface Res<T = any> { status: number; body: T; headers: Headers; raw: Buffer }

export async function startApp() {
  // Loaded here, after the environment is set.
  const { dataSourceOptions } = await import('../src/database/data-source');
  const ds = await new DataSource(dataSourceOptions).initialize();
  await ds.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`);
  await ds.query(`CREATE SCHEMA ${SCHEMA}`);
  const qr = ds.createQueryRunner();
  const run = qr.query.bind(qr);
  qr.query = ((sql: string, params?: unknown[]) => run(sql.replace(/"public"\./g, `"${SCHEMA}".`), params)) as typeof qr.query;
  for (const m of [...ds.migrations].sort((a, b) => Number(a.name!.slice(-13)) - Number(b.name!.slice(-13)))) await m.up(qr);
  await qr.release();
  const [{ current }] = await ds.query('SELECT current_schema() AS current');
  if (current !== SCHEMA) throw new Error('The tests are not in their own schema - stopped');

  const hash = await bcrypt.hash('secret1', 4);
  await ds.query(`INSERT INTO site (name, state_code, gstin) VALUES ('SITE A', '06', '06AAAAA1234A1Z5'), ('SITE B', '07', NULL)`);
  await ds.query(
    `INSERT INTO app_user (username, password_hash, role, site_id) VALUES ('admin', $1, 'ADMIN', NULL), ('keeper', $1, 'USER', 1), ('buyer', $1, 'PURCHASER', NULL), ('viewer', $1, 'VIEWER', NULL)`,
    [hash],
  );
  await ds.query(`INSERT INTO item (code, description, unit, gst_rate, hsn_code) VALUES ('CEM1', 'CEMENT', 'BAGS', 18, '2523'), ('STL1', 'STEEL', 'KGS', 18, NULL), ('DSL1', 'DIESEL', 'LTR', 0, NULL)`);
  await ds.query(`INSERT INTO supplier (name, type, gstin) VALUES ('LOCAL TRADERS', 'SUPPLIER', '06BBBBB1234B1Z5'), ('DELHI TRADERS', 'SUPPLIER', '07CCCCC1234C1Z5'), ('SITE B', 'SITE', NULL)`);

  const { AppModule } = await import('../src/app.module');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ logger: ['error'] });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.listen(0, '127.0.0.1');
  const base = `${(await app.getUrl())}/api`;

  const call = async (token: string | null, method: string, url: string, json?: unknown): Promise<Res> => {
    const form = json instanceof FormData;
    const res = await fetch(base + url, {
      method, body: form ? json : json === undefined ? undefined : JSON.stringify(json),
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(form || json === undefined ? {} : { 'Content-Type': 'application/json' }) },
    });
    const raw = Buffer.from(await res.arrayBuffer());
    const isJson = res.headers.get('content-type')?.includes('json');
    return { status: res.status, headers: res.headers, raw, body: isJson && raw.length ? JSON.parse(raw.toString()) : null };
  };
  const login = async (username: string, siteId = 1, password = 'secret1') => {
    const r = await call(null, 'POST', '/auth/login', { username, password, siteId });
    if (r.status !== 200) throw new Error(`login ${username}: ${r.status} ${JSON.stringify(r.body)}`);
    const token: string = r.body.accessToken;
    return {
      get: (url: string) => call(token, 'GET', url), post: (url: string, json?: unknown) => call(token, 'POST', url, json),
      put: (url: string, json: unknown) => call(token, 'PUT', url, json), patch: (url: string, json: unknown) => call(token, 'PATCH', url, json),
      del: (url: string) => call(token, 'DELETE', url),
    };
  };
  const stop = async () => {
    await app.close();
    await ds.query(`DROP SCHEMA ${SCHEMA} CASCADE`);
    await ds.destroy();
    rmSync(process.env.UPLOAD_DIR!, { recursive: true, force: true });
  };
  return { ds, call, login, stop };
}
