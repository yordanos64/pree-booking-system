import { VehicleType } from '@prisma/client';

type SeatingLayoutTemplate = {
  rows: number;
  seatsPerRow: number;
};

export const VEHICLE_TYPE_CONFIG: Record<
  VehicleType,
  SeatingLayoutTemplate
> = {
  [VehicleType.MINIBUS_12]: {
    rows: 4,
    seatsPerRow: 3,
  },

  [VehicleType.COASTER_30]: {
    rows: 10,
    seatsPerRow: 3,
  },

  [VehicleType.LION_BUS_60]: {
    rows: 10,
    seatsPerRow: 6,
  },
};