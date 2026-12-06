import { PrismaClient } from "@prisma/client";

function resolveDatabaseUrl(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) return undefined;
  try {
    const url = new URL(rawUrl);
    if (url.hostname.includes("-pooler")) {
      if (!url.searchParams.has("pgbouncer")) {
        url.searchParams.set("pgbouncer", "true");
      }
      if (!url.searchParams.has("connect_timeout")) {
        url.searchParams.set("connect_timeout", "15");
      }
      if (!url.searchParams.has("pool_timeout")) {
        url.searchParams.set("pool_timeout", "15");
      }
    }
    return url.toString();
  } catch {
    return rawUrl;
  }
}

function isTransientConnectionError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: string }).code;
  if (code === "P1017" || code === "P1001" || code === "P2024") return true;
  const msg = String((err as { message?: string }).message ?? "");
  return (
    msg.includes("10054") ||
    msg.includes("ConnectionReset") ||
    msg.includes("Closed") ||
    msg.includes("Server has closed the connection") ||
    msg.includes("forcibly closed by the remote host")
  );
}

function createPrismaClient() {
  const datasourceUrl = resolveDatabaseUrl(process.env.DATABASE_URL);
  const base = new PrismaClient({
    ...(datasourceUrl ? { datasourceUrl } : {}),
    log: [
      { emit: "stdout", level: "warn" },
      { emit: "event", level: "error" },
    ],
  });

  base.$on("error", (e) => {
    const msg = e.message ?? "";
    if (
      msg.includes("kind: Closed") ||
      msg.includes("10054") ||
      msg.includes("ConnectionReset")
    ) {
      return;
    }
    console.error("prisma:error", msg);
  });

  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          try {
            return await query(args);
          } catch (err) {
            if (isTransientConnectionError(err)) {
              await new Promise((r) => setTimeout(r, 150));
              return await query(args);
            }
            throw err;
          }
        },
      },
    },
  });
}

type ExtendedPrismaClient = ReturnType<typeof createPrismaClient>;

const globalForPrisma = globalThis as unknown as {
  prisma: ExtendedPrismaClient | undefined;
};

export const db = globalForPrisma.prisma ?? createPrismaClient();

globalForPrisma.prisma = db;
