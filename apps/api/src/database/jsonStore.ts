import {
  open,
  readFile,
  writeFile,
  rename,
  rm,
  mkdir,
  readdir,
  copyFile,
} from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { validate, type Db } from "./schema";
import { seed } from "./seed";
import { migrateWorkflows } from "./migrate-workflows";
export async function persist(dir: string, db: Db) {
  const tmp = join(dir, "db." + randomUUID() + ".tmp");
  const file = await open(tmp, "wx", 0o600);
  try {
    try {
      await file.writeFile(JSON.stringify(db, null, 2));
      await file.sync();
    } finally {
      await file.close();
    }
    await rename(tmp, join(dir, "db.json"));
  } finally {
    await rm(tmp, { force: true }).catch(() => undefined);
  }
}
function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}
export class JsonStore {
  private queue = Promise.resolve();
  private current: Db;
  private constructor(
    private dir: string,
    initial: Db,
    private save: typeof persist,
  ) {
    this.current = deepFreeze(initial);
  }
  static async load(dir: string, save = persist) {
    await mkdir(dir, { recursive: true });
    const files = await readdir(dir);
    if (files.length === 0) {
      const initial = validate(await seed());
      await persist(dir, initial);
      await mkdir(join(dir, "backups"), { recursive: true });
      return new JsonStore(dir, initial, save);
    }
    const raw: unknown = JSON.parse(await readFile(join(dir, "db.json"), "utf8"));
    const data = validate(migrateWorkflows(raw).data);
    return new JsonStore(dir, data, save);
  }
  /**
   * Reads the published snapshot without copying it. The snapshot is deeply
   * frozen, so an accidental mutation throws instead of corrupting shared state.
   */
  read<T>(select: (db: Db) => T) {
    return select(this.current);
  }
  /** Runs one transaction on a private draft and publishes it only after persistence succeeds. */
  write<T>(update: (db: Db) => T) {
    const work = this.queue.then(async () => {
      const draft = structuredClone(this.current);
      draft.revision++;
      const result = await update(draft);
      const checked = validate(draft);
      await this.save(this.dir, checked);
      this.current = deepFreeze(checked);
      return result;
    });
    this.queue = work.then(
      () => undefined,
      () => undefined,
    );
    return work;
  }
  /** File contents live beside the database, only their metadata is stored in it. */
  async saveFile(id: string, content: Buffer) {
    await mkdir(join(this.dir, "attachments"), { recursive: true });
    await writeFile(join(this.dir, "attachments", id), content, { flag: "wx", mode: 0o600 });
  }
  readFile(id: string) {
    return readFile(join(this.dir, "attachments", id));
  }
  async removeFile(id: string) {
    await rm(join(this.dir, "attachments", id), { force: true });
  }
  async backup() {
    await this.queue;
    await mkdir(join(this.dir, "backups"), { recursive: true });
    const backup = join(
      this.dir,
      "backups",
      this.current.revision + "-" + randomUUID() + ".json",
    );
    await copyFile(join(this.dir, "db.json"), backup);
    return backup;
  }
}
