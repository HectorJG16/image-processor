import path from 'path';

export const config = {
  port: Number(process.env.PORT ?? 8080),
  redisHost: process.env.REDIS_HOST ?? '127.0.0.1',
  redisPort: Number(process.env.REDIS_PORT ?? 6379),

  storageDriver: process.env.STORAGE_DRIVER ?? 'local', // local|s3|gcs
  localStorageRoot: process.env.LOCAL_STORAGE_ROOT ?? path.resolve(__dirname, '../../api'),
};