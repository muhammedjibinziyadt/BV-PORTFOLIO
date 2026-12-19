import { GridFSBucket, MongoClient, type Db } from 'mongodb'
import { getMongoEnv } from './env'
import { ensureMongoIndexesAndSeed } from './seed'

declare global {
  var __betroverseMongoClientPromise: Promise<MongoClient> | undefined
  var __betroverseMongoInitPromise: Promise<void> | undefined
}

export async function getMongoClient(): Promise<MongoClient> {
  const { uri } = getMongoEnv()

  if (!globalThis.__betroverseMongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    })
    globalThis.__betroverseMongoClientPromise = client.connect().catch((err) => {
      globalThis.__betroverseMongoClientPromise = undefined
      throw err
    })
  }

  return globalThis.__betroverseMongoClientPromise
}

export async function getMongoDb(): Promise<Db> {
  const { dbName } = getMongoEnv()
  const client = await getMongoClient()
  const db = client.db(dbName)

  if (!globalThis.__betroverseMongoInitPromise) {
    globalThis.__betroverseMongoInitPromise = ensureMongoIndexesAndSeed(db).catch(
      (err) => {
        globalThis.__betroverseMongoInitPromise = undefined
        throw err
      },
    )
  }

  await globalThis.__betroverseMongoInitPromise
  return db
}

export function getGridFSBucket(db: Db, bucketName: string): GridFSBucket {
  return new GridFSBucket(db, { bucketName })
}
