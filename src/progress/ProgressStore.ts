import type { Attempt } from "./types";

const DB = "learn-piano";
const STORE = "attempts";

/**
 * Every attempt, kept in IndexedDB on this device and mirrored in memory (a year of daily practice is a few
 * thousand small records). If IndexedDB is unavailable, progress still works for this visit.
 */
export class ProgressStore {
  private listeners = new Set<() => void>();
  private attempts: readonly Attempt[] = [];
  private db: Promise<IDBDatabase | null>;
  /** Resolves once saved attempts are loaded. */
  readonly loaded: Promise<void>;
  private isLoaded = false;

  constructor(private idb: IDBFactory | undefined = globalThis.indexedDB) {
    this.db = this.open();
    this.loaded = this.db.then(async (db) => {
      if (db) {
        const saved = await request<Attempt[]>(db.transaction(STORE).objectStore(STORE).getAll()).catch(() => []);
        this.attempts = [...saved, ...this.attempts];
      }
      this.isLoaded = true;
      this.emit();
    });
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  getSnapshot = () => this.attempts;
  get ready() {
    return this.isLoaded;
  }

  record(a: Omit<Attempt, "id" | "at"> & { at?: number }): void {
    const attempt: Attempt = { ...a, at: a.at ?? Date.now() };
    this.attempts = [...this.attempts, attempt];
    this.emit();
    void this.db.then((db) => {
      if (!db) return;
      try {
        db.transaction(STORE, "readwrite").objectStore(STORE).add(attempt);
      } catch {
        // Storage full or blocked: the attempt stays in memory for this visit.
      }
    });
  }

  /** Everything, for a backup file. */
  export(): { app: "learn-piano"; version: 1; exportedAt: string; attempts: Attempt[] } {
    return { app: "learn-piano", version: 1, exportedAt: new Date().toISOString(), attempts: this.attempts.map(({ id: _id, ...a }) => a) };
  }

  /** Adds attempts from a backup file, skipping any already here. Returns how many were added. */
  import(data: unknown): number {
    const list = (data as { app?: string; attempts?: unknown })?.app === "learn-piano" ? (data as { attempts: unknown }).attempts : null;
    if (!Array.isArray(list)) throw new Error("This isn't a Learn Piano backup file.");
    const seen = new Set(this.attempts.map((a) => `${a.step}|${a.at}`));
    const fresh = list.filter(isAttempt).filter((a) => !seen.has(`${a.step}|${a.at}`));
    for (const a of fresh) this.record(a);
    return fresh.length;
  }

  private emit() {
    for (const l of this.listeners) l();
  }

  private open(): Promise<IDBDatabase | null> {
    if (!this.idb) return Promise.resolve(null);
    return new Promise((resolve) => {
      try {
        const req = this.idb!.open(DB, 1);
        req.onupgradeneeded = () => {
          const store = req.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
          store.createIndex("step", "step");
          store.createIndex("at", "at");
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
}

function isAttempt(a: unknown): a is Attempt {
  const x = a as Attempt;
  return !!x && typeof x.step === "string" && typeof x.lessonId === "string" && typeof x.at === "number" && typeof x.passed === "boolean" && typeof x.kind === "string";
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
