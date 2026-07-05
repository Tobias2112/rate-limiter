import { Injectable } from "@nestjs/common";
import { RateLimitEntry } from "../domain/rate-limit-entry";
import { RateLimitStore } from "../ports/rate-limit-store";

@Injectable()
export class InMemoryRateLimitStore implements RateLimitStore{
    private readonly entries = new Map<string, RateLimitEntry>()

    async get(key: string): Promise<RateLimitEntry | null> {
        return this.entries.get(key) ?? null;
    }

    async set(key: string, entry: RateLimitEntry): Promise<void>{
        this.entries.set(key, entry)
    }

    async delete(key: string): Promise<void> {
        this.entries.delete(key)
    }

    clear(): void {
        this.entries.clear()
    }
}
