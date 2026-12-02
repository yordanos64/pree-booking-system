/*
  Warnings:

  - The values [MINBUS_12,LINE_BUS_60] on the enum `VehicleType` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `delete_at` on the `vehicles` table. All the data in the column will be lost.
  - You are about to drop the column `isactive` on the `vehicles` table. All the data in the column will be lost.
  - You are about to drop the column `seting_layout` on the `vehicles` table. All the data in the column will be lost.
  - Added the required column `seating_layout` to the `vehicles` table without a default value. This is not possible if the table is not empty.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "VehicleType_new" AS ENUM ('MINIBUS_12', 'COASTER_30', 'LION_BUS_60');
ALTER TABLE "public"."vehicles" ALTER COLUMN "type" DROP DEFAULT;
ALTER TABLE "vehicles" ALTER COLUMN "type" TYPE "VehicleType_new" USING ("type"::text::"VehicleType_new");
ALTER TYPE "VehicleType" RENAME TO "VehicleType_old";
ALTER TYPE "VehicleType_new" RENAME TO "VehicleType";
DROP TYPE "public"."VehicleType_old";
ALTER TABLE "vehicles" ALTER COLUMN "type" SET DEFAULT 'MINIBUS_12';
COMMIT;

-- DropIndex
DROP INDEX "vehicles_isactive_delete_at_idx";

-- DropIndex
DROP INDEX "vehicles_plate_number_key";

-- AlterTable
ALTER TABLE "vehicles" DROP COLUMN "delete_at",
DROP COLUMN "isactive",
DROP COLUMN "seting_layout",
ADD COLUMN     "deleted_at" TIMESTAMP(3),
ADD COLUMN     "is_active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "seating_layout" JSONB NOT NULL,
ALTER COLUMN "type" SET DEFAULT 'MINIBUS_12';

-- CreateIndex
CREATE INDEX "vehicles_is_active_deleted_at_idx" ON "vehicles"("is_active", "deleted_at");
