import type { db } from "@/lib/db";

export type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0];
