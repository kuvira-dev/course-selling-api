import { PrismaClient } from "./generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// DATABASE CLIENT SETUP

// Using Prisma with PostgreSQL adapter for Bun compatibility
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

// Export this to use throughout your app
export const prisma = new PrismaClient({
  adapter,
});

// Debugging
// prisma.$use(async (params, next) => {
//   const before = Date.now();
//   const result = await next(params);
//   const after = Date.now();
//   console.log(`Query ${params.model}.${params.action} took ${after - before}ms`);
//   return result;
// });