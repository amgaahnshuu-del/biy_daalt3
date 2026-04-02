-- AlterTable
ALTER TABLE "JobApplication"
ADD COLUMN "fullName" TEXT NOT NULL DEFAULT '',
ADD COLUMN "phone" TEXT NOT NULL DEFAULT '',
ADD COLUMN "previousJob" TEXT NOT NULL DEFAULT '',
ADD COLUMN "experience" TEXT NOT NULL DEFAULT '';

-- Remove defaults after backfill
ALTER TABLE "JobApplication" ALTER COLUMN "fullName" DROP DEFAULT;
ALTER TABLE "JobApplication" ALTER COLUMN "phone" DROP DEFAULT;
ALTER TABLE "JobApplication" ALTER COLUMN "previousJob" DROP DEFAULT;
ALTER TABLE "JobApplication" ALTER COLUMN "experience" DROP DEFAULT;
