import { config } from '../config';
import { LocalStorage } from './localStorage';
import type { Storage } from './storage';

export function makeStorage(): Storage {
    if (config.storageDriver === 'local') return new LocalStorage(config.localStorageRoot);
    throw new Error(`Unsupported STORAGE_DRIVER: ${config.storageDriver}`);
}