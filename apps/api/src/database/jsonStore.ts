import {
  open,
  readFile,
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
export class JsonStore {
  private queue = Promise.resolve();
  private constructor(
    private dir: string,
    private current: Db,
    private save: typeof persist,
  ) {}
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
  read<T>(select: (db: Db) => T) {
    return select(structuredClone(this.current));
  }
  /** Runs one transaction on a private draft and publishes it only after persistence succeeds. */
  write<T>(update: (db: Db) => T) {
    const work = this.queue.then(async () => {
      const draft = structuredClone(this.current);
      draft.revision++;
      const result = await update(draft);
      const checked = validate(draft);
      await this.save(this.dir, checked);
      this.current = checked;
      return result;
    });
    this.queue = work.then(
      () => undefined,
      () => undefined,
    );
    return work;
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
