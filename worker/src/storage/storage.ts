export interface Storage {
    put(key: string, data: Buffer, contentType: string): Promise<void>;
    get(key: string): Promise<Buffer>;
    exists(key: string): Promise<boolean>;
}