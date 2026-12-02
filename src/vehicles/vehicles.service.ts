import { BadRequestException, ConflictException, Injectable, NotFoundException} from '@nestjs/common';

import { Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';

import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { FindVehiclesQueryDto } from './dto/find-vehicles-query.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { handlePrismaError } from '../common/utils/prisma-error.util';
import { TripStatus } from '@prisma/client';

import { VEHICLE_TYPE_CONFIG} from './config/vehicle-type.config';

import {
  decodeVehicleCursor,
  encodeVehicleCursor,
} from './utils/vehicle-cursor.util';

@Injectable()
export class VehiclesService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}



  async create(dto: CreateVehicleDto) {
    // 1. Normalize plate number
    const plateNumber = dto.plateNumber
      .trim()
      .toUpperCase();

    // 2. Calculate vehicle capacity
     const { rows, seatsPerRow } = VEHICLE_TYPE_CONFIG[dto.type];

    const capacity = rows * seatsPerRow;



    // 4. Check for an existing active vehicle
    const existingVehicle = await this.prisma.vehicle.findFirst({
      where: {
        plateNumber,
        deletedAt: null,
      },
      select: {
        id: true,
      },
    });

    if (existingVehicle) {
      throw new ConflictException(
        'A vehicle with this plate number already exists',
      );
    }

    // 5. Generate vehicle seats
    const seats = Array.from(
      { length: capacity },
      (_, index) => ({
        seatNumber: String(index + 1),
        rowNumber: Math.floor(index / seatsPerRow) + 1,
        columnNumber: (index % seatsPerRow) + 1,
      }),
    );

    // 6. Create vehicle and its seats
    try {
      return await this.prisma.vehicle.create({
        data: {
          plateNumber,
          type: dto.type,
          capacity,
          seatingLayout: {
            rows,
            seatsPerRow,
          },
          brand: dto.brand,

          seats: {
            create: seats,
          },
        },

        // 7. Select response fields
        select: {
          id: true,
          plateNumber: true,
          type: true,
          brand: true,
          capacity: true,
          seatingLayout: true,
          isActive: true,
          createdAt: true,

          seats: {
            select: {
              id: true,
              seatNumber: true,
              rowNumber: true,
              columnNumber: true,
            },
          },
        },
      });
    }
    catch (error) {


    handlePrismaError(error);
  }
  }




  async findAll(query: FindVehiclesQueryDto) {
    // 1. Set default limit
    const limit = query.limit ?? 10;

    // 2. Build database filter
    const where: Prisma.VehicleWhereInput = {
      deletedAt: null,
    };

    // 3. Filter by active status
    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }
if (query.type !== undefined) {
  where.type = query.type;
}


    // 5. Search by plate number
    if (query.plateNumber !== undefined) {
      where.plateNumber = {
        contains: query.plateNumber,
        mode: 'insensitive',
      };
    }

    // 6. Decode cursor when provided
    const cursorData =
      query.cursor !== undefined
        ? decodeVehicleCursor(query.cursor)
        : undefined;

    // 7. Apply cursor conditions
    if (cursorData) {
      where.OR = [
        {
          createdAt: {
            lt: cursorData.createdAt,
          },
        },
        {
          createdAt: cursorData.createdAt,
          id: {
            lt: cursorData.id,
          },
        },
      ];
    }

    // 8. Fetch limit + 1 records
    const vehicles = await this.prisma.vehicle.findMany({
      where,

      take: limit + 1,

      orderBy: [
        { createdAt: 'desc' },
        { id: 'desc' },
      ],

      select: {
        id: true,
        type: true,
        plateNumber: true,
        capacity: true,
        brand: true,
        isActive: true,
        createdAt: true,
      },
    });

    // 9. Determine whether another page exists
    const hasNextPage = vehicles.length > limit;

    // 10. Remove extra record
    const data = hasNextPage
      ? vehicles.slice(0, limit)
      : vehicles;

    // 11. Get last returned vehicle
    const lastVehicle = data[data.length - 1];

    // 12. Generate next cursor
    const nextCursor =
      hasNextPage && lastVehicle
        ? encodeVehicleCursor({
            createdAt: lastVehicle.createdAt,
            id: lastVehicle.id,
          })
        : null;

    // 13. Return response
    return {
      data,
      pagination: {
        limit,
        hasNextPage,
        nextCursor,
      },
    };
  }
 async findOne(id:string){
  const vehicle = await this.prisma.vehicle.findUnique({
    where:{
      id ,
      deletedAt : null,
    },
    select:{

      id: true,
      type: true,
      plateNumber: true,
      capacity: true,
      brand: true,
      seatingLayout: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },


  })
  if(!vehicle) {
    throw new NotFoundException(`vehicle with this ID ${id} not found`)
  }
  return  vehicle
 }
 async update(id: string, dto: UpdateVehicleDto) {
  try {
    // 1. Validate update fields
    if (dto.isActive === undefined) {
      throw new BadRequestException(
        'No fields provided for this update',
      );
    }

    // 2. Update vehicle
    return await this.prisma.vehicle.update({
      where: {
        id,
        deletedAt: null,
      },
      data: {
        isActive: dto.isActive,
      },
      select: {
        id: true,
        plateNumber: true,
        isActive: true,
        updatedAt: true,
      },
    });
  } catch (error) {
    if (
      error instanceof BadRequestException ||
      error instanceof NotFoundException
    ) {
      throw error;
    }

    handlePrismaError(error);
  }
}
async remove(id: string) {
  try {
    return await this.prisma.$transaction(async (tx) => {
      // 1. Check vehicle existence
      const vehicle = await tx.vehicle.findFirst({
        where: {
          id,
          deletedAt: null,
        },
        select: {
          id: true,
        },
      });

      if (!vehicle) {
        throw new NotFoundException(
          `Vehicle with ID ${id} not found`,
        );
      }

      // 2. Check active trips
      const activeTrip = await tx.trip.findFirst({
        where: {
          vehicleId: id,
          status: {
            in: [
              TripStatus.SCHEDULED,
              TripStatus.IN_PROGRESS,
            ],
          },
        },
        select: {
          status: true,
        },
      });

      if (activeTrip) {
        throw new ConflictException(
          `Cannot delete vehicle because it has a ${activeTrip.status.toLowerCase()} trip`,
        );
      }

      // 3. Soft delete
      await tx.vehicle.update({
        where: {
          id,
        },
        data: {
          deletedAt: new Date(),
          isActive: false,
        },
      });

      return {
        message: 'Vehicle deleted successfully',
      };
    });
  } catch (error) {
    if (
      error instanceof NotFoundException ||
      error instanceof ConflictException
    ) {
      throw error;
    }

    handlePrismaError(error);
  }
}
async restore(id: string) {
  try {
    const vehicle = await this.prisma.vehicle.findFirst({
      where: {
        id,
        deletedAt: {
          not: null,
        },
      },
      select: {
        id: true,
      },
    });

    if (!vehicle) {
      throw new NotFoundException(
        `Deleted vehicle with ID ${id} not found`,
      );
    }

    return await this.prisma.vehicle.update({
      where: {
        id,
      },
      data: {
        deletedAt: null,
        isActive: true,
      },
    });
  } catch (error) {
    if (error instanceof NotFoundException) {
      throw error;
    }

    handlePrismaError(error);
  }
}
}
