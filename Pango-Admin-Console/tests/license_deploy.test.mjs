import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readWorkerConfig } from '../licenseConfig.mjs'
import { preparationConfig, migrationDefinitions, missingTables } from '../scripts/prepare-license-deploy.mjs'

test('deployment preserves the existing worker state, including quoted flags, duplicates and CRLF', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'pango-deploy-flags-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const path = join(directory, 'database.env')
  const read = () => readWorkerConfig(['--config', path])
  for (const [flags, expected] of [
    ['LICENSE_DELIVERY_ENABLED=true\nLICENSE_SEND_ENABLED=true', 'true'],
    ['LICENSE_DELIVERY_ENABLED="true"\nLICENSE_SEND_ENABLED=false\n LICENSE_SEND_ENABLED = "true"', 'true'],
    ['LICENSE_DELIVERY_ENABLED=true\nLICENSE_SEND_ENABLED=true\nLICENSE_SEND_ENABLED=false', 'false'],
    ['LICENSE_DELIVERY_ENABLED=true\nLICENSE_SEND_ENABLED=false', 'false'],
    ['LICENSE_DELIVERY_ENABLED=false\nLICENSE_SEND_ENABLED=true', 'false'],
    ['LICENSE_SEND_ENABLED=true', 'false'],
    ['LICENSE_DELIVERY_ENABLED=true\nLICENSE_SEND_ENABLED=invalid', 'false'],
    ['# LICENSE_SEND_ENABLED=true', 'false']
  ]) {
    const original = ('# comment\nPANGO_DB_PASSWORD="test=only"\n' + flags + '\n').replaceAll('\n', '\r\n')
    await writeFile(path, original)
    const updated = preparationConfig(original, read())
    await writeFile(path, updated)
    const result = read()
    assert.equal(result.LICENSE_SEND_ENABLED, expected, flags)
    assert.equal(result.LICENSE_DELIVERY_ENABLED, 'true')
    assert.equal(result.PANGO_DB_PASSWORD, 'test=only')
    assert.equal(updated.match(/^LICENSE_SEND_ENABLED=/gm).length, 1)
    assert.equal(preparationConfig(updated, result), updated)
  }
})

test('only the eleven additive admin tables are eligible; portal ALTER is excluded', async () => {
  const definitions = await migrationDefinitions()
  assert.equal(definitions.length, 11)
  assert.ok(definitions.every(item => item.columns.length && !/\b(?:ALTER|DROP|DELETE|UPDATE|INSERT)\s/i.test(item.sql)))
  const db = { query: async sql => {
    assert.match(sql, /^SELECT TABLE_NAME/)
    return [[{ TABLE_NAME: 'dto_license_application', ENGINE: 'InnoDB' }]]
  } }
  assert.equal((await missingTables(db, definitions)).length, 11)
})

test('wrong database and malformed existing tables stop deployment without DDL', async () => {
  const definitions = await migrationDefinitions()
  await assert.rejects(missingTables({ query: async () => [[]] }, definitions), /application table is missing/)
  const queries = []
  const db = { query: async sql => {
    queries.push(sql)
    if (sql.startsWith('SELECT TABLE_NAME')) return [[{ TABLE_NAME: 'dto_license_application', ENGINE: 'InnoDB' }, { TABLE_NAME: 'dto_license_file', ENGINE: 'MyISAM' }]]
    throw new Error('unexpected query')
  } }
  await assert.rejects(missingTables(db, definitions), /expected InnoDB/)
  assert.equal(queries.length, 1)
})

test('existing complete tables need no migrations; unique mail deduplication is required', async () => {
  const definitions = await migrationDefinitions()
  let indexRows = [{ Key_name: 'dedupe_key', Non_unique: 0, Column_name: 'dedupe_key' }]
  const db = { query: async sql => {
    if (sql.startsWith('SELECT TABLE_NAME')) return [[{ TABLE_NAME: 'dto_license_application', ENGINE: 'InnoDB' }, ...definitions.map(item => ({ TABLE_NAME: item.table, ENGINE: 'InnoDB' }))]]
    if (sql.startsWith('SHOW INDEX')) return [indexRows]
    assert.match(sql, /^SELECT .* LIMIT 0$/)
    return [[]]
  } }
  assert.deepEqual(await missingTables(db, definitions), [])
  indexRows = [{ Key_name: 'wrong', Non_unique: 0, Column_name: 'dedupe_key' }, { Key_name: 'wrong', Non_unique: 0, Column_name: 'id' }]
  await assert.rejects(missingTables(db, definitions), /unique dedupe_key/)
})

test('upgrading previous schema only adds CC preference and recipient history tables',async()=>{
 const definitions=await migrationDefinitions(),added=['dto_license_cc','dto_license_mail_recipients']
 const db={query:async sql=>{
  if(sql.startsWith('SELECT TABLE_NAME'))return [[{TABLE_NAME:'dto_license_application',ENGINE:'InnoDB'},...definitions.filter(d=>!added.includes(d.table)).map(d=>({TABLE_NAME:d.table,ENGINE:'InnoDB'}))]]
  if(sql.startsWith('SHOW INDEX'))return [[{Key_name:'dedupe_key',Non_unique:0,Column_name:'dedupe_key'}]]
  return [[]]
 }}
 assert.deepEqual((await missingTables(db,definitions)).map(d=>d.table),added)
})
