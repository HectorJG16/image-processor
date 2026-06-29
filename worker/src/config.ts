import path from 'path';

export const config = {
  redisHost: process.env.REDIS_HOST ?? '127.0.0.1',
  redisPort: Number(process.env.REDIS_PORT ?? 6379),
  apiBase: process.env.API_BASE ?? 'http://localhost:8080',

  storageDriver: process.env.STORAGE_DRIVER ?? 'local',
  localStorageRoot: process.env.LOCAL_STORAGE_ROOT ?? path.resolve(__dirname, '../../api'),
  internalApiSecret: process.env.INTERNAL_API_SECRET ?? 'dev-internal-secret',
};
