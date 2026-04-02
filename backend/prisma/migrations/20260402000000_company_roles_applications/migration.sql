/*
  Warnings:

  - The values [AGENT,COMPANY] on the enum `Role` will be removed. If these variants are still used in the database, this will fail.
*/

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- Safely remap legacy roles into new enum
CREATE TYPE "Role_new" AS ENUM ('ADMIN', 'USER', 'COMPANY_ADMIN', 'COMPANY_AGENT', 'COMPANY_EMPLOYEE');
ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "User" ALTER COLUMN "role" TYPE TEXT USING ("role"::text);
UPDATE "User"
SET "role" = CASE
  WHEN "role" = 'COMPANY' THEN 'COMPANY_ADMIN'
  WHEN "role" = 'AGENT' THEN 'COMPANY_AGENT'
  ELSE "role"
END;
ALTER TABLE "User" ALTER COLUMN "role" TYPE "Role_new" USING ("role"::"Role_new");
DROP TYPE "Role";
ALTER TYPE "Role_new" RENAME TO "Role";
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'USER';

-- AlterTable
ALTER TABLE "User" ADD COLUMN "companyId" TEXT;

-- Backfill companyId for company owners
UPDATE "User"
SET "companyId" = "Company"."id"
FROM "Company"
WHERE "Company"."ownerId" = "User"."id";

-- CreateTable
CREATE TABLE "JobApplication" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'default',
    "companyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "message" TEXT,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobApplication_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "JobApplication_companyId_userId_key" ON "JobApplication"("companyId", "userId");
CREATE INDEX "JobApplication_tenantId_idx" ON "JobApplication"("tenantId");
CREATE INDEX "JobApplication_companyId_idx" ON "JobApplication"("companyId");
CREATE INDEX "JobApplication_userId_idx" ON "JobApplication"("userId");
CREATE INDEX "JobApplication_status_idx" ON "JobApplication"("status");
CREATE INDEX "JobApplication_tenantId_companyId_idx" ON "JobApplication"("tenantId", "companyId");
CREATE INDEX "User_companyId_idx" ON "User"("companyId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "JobApplication" ADD CONSTRAINT "JobApplication_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "JobApplication" ADD CONSTRAINT "JobApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "JobApplication" ADD CONSTRAINT "JobApplication_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
