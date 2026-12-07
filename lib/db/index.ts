import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "./schema";

declare global {
  // eslint-disable-next-line no-var
  var __postgresClient: ReturnType<typeof postgres> | undefined;
}

const connectionString = process.env.SUPABASE_DB_URL;

if (!connectionString) {
  throw new Error(
    "SUPABASE_DB_URL não definido. Configure a variável no arquivo .env.local.",
  );
}

const isLocalDb =
  /@(localhost|127\.0\.0\.1)(:|\/)/i.test(connectionString) ||
  process.env.DATABASE_SSL === "disable";

// O pooler do Supabase na porta 6543 (modo transação) não suporta prepared statements.
const isTransactionPooler = /pooler\.supabase\.com:6543/i.test(connectionString);

// Cada instância serverless abre seu próprio pool; manter pequeno para não
// estourar o limite de clientes do pooler.
const client =
  global.__postgresClient ??
  postgres(connectionString, {
    ssl: isLocalDb ? false : "require",
    max: isLocalDb ? 10 : 3,
    idle_timeout: 20,
    connect_timeout: 15,
    prepare: !isTransactionPooler,
  });

if (process.env.NODE_ENV !== "production") {
  global.__postgresClient = client;
}

export const db = drizzle(client, { schema });
