import path from 'path';

export const config = {
  port: Number(process.env.PORT ?? 8080),
  redisHost: process.env.REDIS_HOST ?? '127.0.0.1',
  redisPort: Number(process.env.REDIS_PORT ?? 6379),

  pgHost: process.env.PGHOST ?? process.env.POSTGRES_HOST ?? 'localhost',
  pgPort: Number(process.env.PGPORT ?? process.env.POSTGRES_PORT ?? 5432),
  pgUser: process.env.PGUSER ?? process.env.POSTGRES_USER ?? 'postgres',
  pgPassword: process.env.PGPASSWORD ?? process.env.POSTGRES_PASSWORD ?? 'postgres',
  pgDatabase: process.env.PGDATABASE ?? process.env.POSTGRES_DB ?? 'taskapp',

  storageDriver: process.env.STORAGE_DRIVER ?? 'local', // local|s3|gcs
  localStorageRoot: process.env.LOCAL_STORAGE_ROOT ?? path.resolve(__dirname, '../../api'),

  maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES ?? 10 * 1024 * 1024),
  internalApiSecret: process.env.INTERNAL_API_SECRET ?? 'dev-internal-secret',
};
