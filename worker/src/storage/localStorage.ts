import fs from 'fs/promises';
import path from 'path';
import { Storage } from './storage';

export class LocalStorage implements Storage {
    constructor(private root: string) {}

    private fullPath(key: string) {
        console.log('LocalStorage root:', JSON.stringify(this.root));
        console.log('LocalStorage key:', JSON.stringify(key));
        return path.join(this.root, key);
    }

    async put(key: string, data: Buffer) {
        const p = this.fullPath(key);
        await fs.mkdir(path.dirname(p), { recursive: true });
        await fs.writeFile(p, data);
    }

    async get(key: string) {
        return fs.readFile(this.fullPath(key));
    }

    async exists(key: string) {
        try {
            await fs.access(this.fullPath(key));
            return true;
        } catch {
            return false;
        }
    }
}