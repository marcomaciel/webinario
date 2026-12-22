import path from "node:path";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { hash } from "@node-rs/argon2";
import { db, schema } from "@/db";
import { raiseAlert, errorText } from "@/lib/alerts";
import { checkQueueStalled, processDueJobs, sendReminders, tagNotOpened } from "@/lib/jobs";

const g = globalThis as unknown as { __wbBooted?: boolean };

export async function boot() {
  if (g.__wbBooted) return;
  g.__wbBooted = true;

  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  await seedAdmin();

  process.on("unhandledRejection", (reason) => {
    void raiseAlert("processo:unhandledRejection", "Erro não tratado no servidor", errorText(reason));
  });
  process.on("uncaughtException", (err) => {
    void raiseAlert("processo:uncaughtException", "Exceção não tratada no servidor", errorText(err));
  });

  loop("fila", 5_000, async () => {
    // processa em rajadas enquanto houver trabalho
    while ((await processDueJobs()) > 0) {}
  });
  loop("lembretes", 30_000, sendReminders);
  loop("nao-abriu", 5 * 60_000, tagNotOpened);
  loop("fila-parada", 5 * 60_000, checkQueueStalled);
  console.log("[boot] migrações aplicadas, worker iniciado");
}

function loop(name: string, everyMs: number, fn: () => Promise<void>) {
  let running = false;
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await fn();
    } catch (err) {
      await raiseAlert(`worker:${name}`, `Falha na rotina "${name}"`, errorText(err));
    } finally {
      running = false;
    }
  }, everyMs).unref();
}

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  const [existing] = await db.select().from(schema.admins).where(eq(schema.admins.email, email));
  if (existing) return; // senha só é definida na criação; trocar depois pelo painel/banco
  await db.insert(schema.admins).values({ email, passwordHash: await hash(password) });
  console.log(`[boot] admin ${email} criado`);
}
