-- CreateEnum
CREATE TYPE "TripSeatStatus" AS ENUM (
    'AVAILABLE',
    'HELD',
    'BOOKED',
    'BLOCKED'
);

-- CreateTable
CREATE TABLE "vehicle_seats" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "seatNumber" TEXT NOT NULL,
    "rowNumber" INTEGER NOT NULL,
    "columnNumber" INTEGER NOT NULL,

    CONSTRAINT "vehicle_seats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trip_seats" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "vehicleSeatId" TEXT NOT NULL,
    "status" "TripSeatStatus" NOT NULL DEFAULT 'AVAILABLE',
    "heldUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trip_seats_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_seats_vehicleId_seatNumber_key"
ON "vehicle_seats"("vehicleId", "seatNumber");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_seats_vehicleId_rowNumber_columnNumber_key"
ON "vehicle_seats"("vehicleId", "rowNumber", "columnNumber");

-- CreateIndex
CREATE INDEX "trip_seats_tripId_status_idx"
ON "trip_seats"("tripId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "trip_seats_tripId_vehicleSeatId_key"
ON "trip_seats"("tripId", "vehicleSeatId");

-- AddForeignKey
ALTER TABLE "vehicle_seats"
ADD CONSTRAINT "vehicle_seats_vehicleId_fkey"
FOREIGN KEY ("vehicleId")
REFERENCES "vehicles"("id")
ON DELETE RESTRICT
ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_seats"
ADD CONSTRAINT "trip_seats_tripId_fkey"
FOREIGN KEY ("tripId")
REFERENCES "Trip"("id")
ON DELETE RESTRICT
ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_seats"
ADD CONSTRAINT "trip_seats_vehicleSeatId_fkey"
FOREIGN KEY ("vehicleSeatId")
REFERENCES "vehicle_seats"("id")
ON DELETE RESTRICT
ON UPDATE CASCADE;

-- Enforce unique names for active terminals.
CREATE UNIQUE INDEX "terminals_name_active_idx"
ON "Terminal"("name")
WHERE "deletedAt" IS NULL;

-- Enforce unique plate numbers for active vehicles.
CREATE UNIQUE INDEX "vehicles_plate_number_active_idx"
ON "vehicles"("plate_number")
WHERE "deleted_at" IS NULL;