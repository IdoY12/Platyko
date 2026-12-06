/**
 * Prisma seed orchestrator: loads the question bank from `content/`.
 *
 * Responsibility: run the content seed in one transaction (a mid-seed crash must never leave
 * content tables empty or partial) and disconnect Prisma.
 * Layer: backend prisma seed
 * Consumers: prisma CLI via package.json script
 */

import { PrismaClient } from "@prisma/client";
import { injectDatabaseUrlFromConfig } from "@project/db";
import { seedContent } from "./content/seedContent.js";

injectDatabaseUrlFromConfig();

const prisma = new PrismaClient();

async function main(): Promise<void> {
  await prisma.$transaction((tx) => seedContent(tx), { timeout: 120_000 });
  console.log("Seed complete: question bank.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
