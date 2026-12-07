-- AlterTable
ALTER TABLE "Item" ADD COLUMN "translations" JSONB NOT NULL DEFAULT '{}';

-- AlterTable
ALTER TABLE "ContentUnit" ADD COLUMN "translations" JSONB NOT NULL DEFAULT '{}';
