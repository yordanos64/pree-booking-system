
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { Test, TestingModule } from '@nestjs/testing';
import {
  Prisma,
  TripStatus,
  VehicleType,
} from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import { CreateVehicleDto } from '../dto/create-vehicle.dto';
import { encodeVehicleCursor } from '../utils/vehicle-cursor.util';
import { VehiclesService } from '../vehicles.service';

describe('VehiclesService', () => {
  let service: VehiclesService;

  // Mock Prisma dependency
  const prismaMock = {
    vehicle: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },

    trip: {
      findFirst: jest.fn(),
    },

    $transaction: jest.fn(),
  };

  // Test input
  const vehicleDto: CreateVehicleDto = {
    plateNumber: ' aa-12345 ',
    type: VehicleType.MINIBUS_12,
    brand: 'Toyota',
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    prismaMock.$transaction.mockImplementation(
      async (callback: any) => callback(prismaMock),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VehiclesService,
        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    service = module.get<VehiclesService>(VehiclesService);
  });

  // ============================================
  // CREATE
  // ============================================

  describe('create', () => {
    it('should reject an existing active plate number', async () => {
      // Arrange
      prismaMock.vehicle.findFirst.mockResolvedValue({
        id: 'existing-vehicle',
      });

      // Act & Assert
      await expect(
        service.create(vehicleDto),
      ).rejects.toBeInstanceOf(ConflictException);

      // Verify duplicate check
      expect(prismaMock.vehicle.findFirst).toHaveBeenCalledWith({
        where: {
          plateNumber: 'AA-12345',
          deletedAt: null,
        },
        select: {
          id: true,
        },
      });

      // Vehicle creation must not happen
      expect(prismaMock.vehicle.create).not.toHaveBeenCalled();
    });

    it('should create a vehicle with its seats', async () => {
      // Arrange
      const expectedSeatData = Array.from(
        { length: 12 },
        (_, index) => ({
          seatNumber: String(index + 1),
          rowNumber: Math.floor(index / 3) + 1,
          columnNumber: (index % 3) + 1,
        }),
      );

      const createdSeats = expectedSeatData.map((seat, index) => ({
        id: `seat-${index + 1}`,
        ...seat,
      }));

      const createdVehicle = {
        id: 'vehicle-1',
        plateNumber: 'AA-12345',
        type: VehicleType.MINIBUS_12,
        brand: 'Toyota',
        capacity: 12,
        seatingLayout: {
          rows: 4,
          seatsPerRow: 3,
        },
        isActive: true,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        seats: createdSeats,
      };

      prismaMock.vehicle.findFirst.mockResolvedValue(null);
      prismaMock.vehicle.create.mockResolvedValue(createdVehicle);

      // Act
      const result = await service.create(vehicleDto);

      // Assert duplicate check
      expect(prismaMock.vehicle.findFirst).toHaveBeenCalledWith({
        where: {
          plateNumber: 'AA-12345',
          deletedAt: null,
        },
        select: {
          id: true,
        },
      });

      // Assert vehicle and seat creation
      expect(prismaMock.vehicle.create).toHaveBeenCalledWith({
        data: {
          plateNumber: 'AA-12345',
          type: VehicleType.MINIBUS_12,
          capacity: 12,
          seatingLayout: {
            rows: 4,
            seatsPerRow: 3,
          },
          brand: 'Toyota',
          seats: {
            create: expectedSeatData,
          },
        },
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

      expect(result).toEqual(createdVehicle);
    });

    it('should throw ConflictException when plate number violates unique constraint', async () => {
      // Arrange
      const prismaError = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed on the fields: (`plate_number`)',
        {
          code: 'P2002',
          clientVersion: '6.19.3',
          meta: {
            target: ['plate_number'],
          },
        },
      );

      prismaMock.vehicle.findFirst.mockResolvedValue(null);
      prismaMock.vehicle.create.mockRejectedValue(prismaError);

      // Act & Assert
      await expect(
        service.create(vehicleDto),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(prismaMock.vehicle.findFirst).toHaveBeenCalledWith({
        where: {
          plateNumber: 'AA-12345',
          deletedAt: null,
        },
        select: {
          id: true,
        },
      });

      expect(prismaMock.vehicle.create).toHaveBeenCalledTimes(1);
    });
  });

  // ============================================
  // FIND ALL
  // ============================================

  describe('findAll', () => {
    it('should return vehicles with the default pagination limit', async () => {
      const vehicles = [
        {
          id: 'vehicle-1',
          plateNumber: 'AA-12345',
          type: VehicleType.MINIBUS_12,
          capacity: 12,
          brand: 'Toyota',
          isActive: true,
          createdAt: new Date('2026-01-02T00:00:00.000Z'),
        },
      ];

      prismaMock.vehicle.findMany.mockResolvedValue(vehicles);

      const result = await service.findAll({});

      expect(prismaMock.vehicle.findMany).toHaveBeenCalledWith({
        where: {
          deletedAt: null,
        },
        take: 11,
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

      expect(result).toEqual({
        data: vehicles,
        pagination: {
          limit: 10,
          hasNextPage: false,
          nextCursor: null,
        },
      });
    });

    it('should exclude soft-deleted vehicles', async () => {
      prismaMock.vehicle.findMany.mockResolvedValue([]);

      await service.findAll({});

      expect(prismaMock.vehicle.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            deletedAt: null,
          },
        }),
      );
    });

    it('should indicate when another page exists', async () => {
      const vehicles = Array.from(
        { length: 11 },
        (_, index) => ({
          id: `vehicle-${index + 1}`,
          type: VehicleType.MINIBUS_12,
          plateNumber: `AA-${index + 1}`,
          capacity: 12,
          brand: 'Toyota',
          isActive: true,
          createdAt: new Date(
            `2026-01-${String(index + 1).padStart(2, '0')}T00:00:00.000Z`,
          ),
        }),
      );

      prismaMock.vehicle.findMany.mockResolvedValue(vehicles);

      const result = await service.findAll({});

      expect(result.data).toHaveLength(10);
      expect(result.pagination.hasNextPage).toBe(true);
      expect(result.pagination.nextCursor).not.toBeNull();

      expect(prismaMock.vehicle.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 11,
        }),
      );
    });

    it('should respect a custom pagination limit', async () => {
      const vehicles = Array.from(
        { length: 5 },
        (_, index) => ({
          id: `vehicle-${index + 1}`,
          type: VehicleType.MINIBUS_12,
          plateNumber: `AA-${index + 1}`,
          capacity: 12,
          brand: 'Toyota',
          isActive: true,
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
      );

      prismaMock.vehicle.findMany.mockResolvedValue(vehicles);

      const result = await service.findAll({ limit: 5 });

      expect(prismaMock.vehicle.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 6,
        }),
      );

      expect(result.data).toHaveLength(5);
      expect(result.pagination).toEqual({
        limit: 5,
        hasNextPage: false,
        nextCursor: null,
      });
    });

    it('should filter vehicles by active status', async () => {
      prismaMock.vehicle.findMany.mockResolvedValue([]);

      await service.findAll({ isActive: false });

      expect(prismaMock.vehicle.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            deletedAt: null,
            isActive: false,
          },
        }),
      );
    });

    it('should filter vehicles by type', async () => {
      prismaMock.vehicle.findMany.mockResolvedValue([]);

      await service.findAll({
        type: VehicleType.COASTER_30,
      });

      expect(prismaMock.vehicle.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            deletedAt: null,
            type: VehicleType.COASTER_30,
          },
        }),
      );
    });

    it('should filter vehicles by plate number', async () => {
      prismaMock.vehicle.findMany.mockResolvedValue([]);

      await service.findAll({
        plateNumber: 'AA',
      });

      expect(prismaMock.vehicle.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            deletedAt: null,
            plateNumber: {
              contains: 'AA',
              mode: 'insensitive',
            },
          },
        }),
      );
    });

    it('should combine multiple filters', async () => {
      prismaMock.vehicle.findMany.mockResolvedValue([]);

      await service.findAll({
        isActive: false,
        type: VehicleType.COASTER_30,
        plateNumber: 'AA',
      });

      expect(prismaMock.vehicle.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            deletedAt: null,
            isActive: false,
            type: VehicleType.COASTER_30,
            plateNumber: {
              contains: 'AA',
              mode: 'insensitive',
            },
          },
        }),
      );
    });

    it('should apply cursor pagination correctly', async () => {
      const createdAt = new Date('2026-01-01T10:00:00.000Z');

      const vehicleId = '550e8400-e29b-41d4-a716-446655440000';

      const cursor = encodeVehicleCursor({
        createdAt,
        id: vehicleId,
      });

      prismaMock.vehicle.findMany.mockResolvedValue([]);

      await service.findAll({ cursor });

      expect(prismaMock.vehicle.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            deletedAt: null,
            OR: [
              {
                createdAt: { lt: createdAt },
              },
              {
                createdAt,
                id: { lt: vehicleId },
              },
            ],
          },
          take: 11,
        }),
      );
    });
  });

  // ============================================
  // FIND ONE
  // ============================================

  describe('findOne', () => {
    it('should return a vehicle when it exists', async () => {
      const mockVehicle = {
        id: '550e8400-e29b-41d4-a716-446655440000',
        type: VehicleType.MINIBUS_12,
        plateNumber: 'AA-12345',
        capacity: 12,
        brand: 'Toyota',
        seatingLayout: {
          rows: 4,
          seatsPerRow: 3,
        },
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prismaMock.vehicle.findUnique.mockResolvedValue(mockVehicle);

      const result = await service.findOne(mockVehicle.id);

      expect(prismaMock.vehicle.findUnique).toHaveBeenCalledWith({
        where: {
          id: mockVehicle.id,
          deletedAt: null,
        },
        select: {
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
      });

      expect(result).toEqual(mockVehicle);
    });

    it('should throw NotFoundException when vehicle does not exist', async () => {
      const vehicleId = '550e8400-e29b-41d4-a716-446655440000';

      prismaMock.vehicle.findUnique.mockResolvedValue(null);

      await expect(
        service.findOne(vehicleId),
      ).rejects.toThrow(NotFoundException);

      expect(prismaMock.vehicle.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: vehicleId,
            deletedAt: null,
          },
        }),
      );
    });
  });

  // ============================================
  // UPDATE
  // ============================================

  describe('update', () => {
    it('should deactivate a vehicle successfully', async () => {
      const vehicleId = '550e8400-e29b-41d4-a716-446655440000';
      const dto = { isActive: false };

      const mockVehicle = {
        id: vehicleId,
        plateNumber: 'AA-12345',
        isActive: false,
        updatedAt: new Date(),
      };

      prismaMock.vehicle.update.mockResolvedValue(mockVehicle);

      const result = await service.update(vehicleId, dto);

      expect(prismaMock.vehicle.update).toHaveBeenCalledWith({
        where: {
          id: vehicleId,
          deletedAt: null,
        },
        data: {
          isActive: false,
        },
        select: {
          id: true,
          plateNumber: true,
          isActive: true,
          updatedAt: true,
        },
      });

      expect(result).toEqual(mockVehicle);
    });

    it('should reject an empty update', async () => {
      const vehicleId = '550e8400-e29b-41d4-a716-446655440000';

      await expect(
        service.update(vehicleId, {}),
      ).rejects.toThrow(BadRequestException);

      expect(prismaMock.vehicle.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when vehicle does not exist', async () => {
      const vehicleId = '550e8400-e29b-41d4-a716-446655440000';

      const prismaError = new Prisma.PrismaClientKnownRequestError(
        'Record to update not found.',
        {
          code: 'P2025',
          clientVersion: '6.19.3',
        },
      );

      prismaMock.vehicle.update.mockRejectedValue(prismaError);

      await expect(
        service.update(vehicleId, { isActive: false }),
      ).rejects.toThrow(NotFoundException);

      expect(prismaMock.vehicle.update).toHaveBeenCalledWith({
        where: {
          id: vehicleId,
          deletedAt: null,
        },
        data: {
          isActive: false,
        },
        select: {
          id: true,
          plateNumber: true,
          isActive: true,
          updatedAt: true,
        },
      });
    });
  });

  // ============================================
  // REMOVE
  // ============================================

  describe('remove', () => {
    it('should throw NotFoundException when vehicle does not exist', async () => {
      const vehicleId = '550e8400-e29b-41d4-a716-446655440000';

      prismaMock.vehicle.findFirst.mockResolvedValue(null);

      await expect(
        service.remove(vehicleId),
      ).rejects.toThrow(NotFoundException);

      expect(prismaMock.vehicle.findFirst).toHaveBeenCalledWith({
        where: {
          id: vehicleId,
          deletedAt: null,
        },
        select: {
          id: true,
        },
      });

      expect(prismaMock.trip.findFirst).not.toHaveBeenCalled();
      expect(prismaMock.vehicle.update).not.toHaveBeenCalled();
    });

    it('should reject deletion when vehicle has an active trip', async () => {
      const vehicleId = '550e8400-e29b-41d4-a716-446655440000';

      prismaMock.vehicle.findFirst.mockResolvedValue({
        id: vehicleId,
      });

      prismaMock.trip.findFirst.mockResolvedValue({
        status: TripStatus.SCHEDULED,
      });

      await expect(
        service.remove(vehicleId),
      ).rejects.toThrow(ConflictException);

      expect(prismaMock.trip.findFirst).toHaveBeenCalledWith({
        where: {
          vehicleId,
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

      expect(prismaMock.vehicle.update).not.toHaveBeenCalled();
    });

    it('should soft delete a vehicle successfully', async () => {
      const vehicleId = '550e8400-e29b-41d4-a716-446655440000';

      prismaMock.vehicle.findFirst.mockResolvedValue({
        id: vehicleId,
      });

      prismaMock.trip.findFirst.mockResolvedValue(null);

      prismaMock.vehicle.update.mockResolvedValue({
        id: vehicleId,
        deletedAt: new Date(),
        isActive: false,
      });

      const result = await service.remove(vehicleId);

      expect(prismaMock.vehicle.update).toHaveBeenCalledWith({
        where: {
          id: vehicleId,
        },
        data: {
          deletedAt: expect.any(Date),
          isActive: false,
        },
      });

      expect(result).toEqual({
        message: 'Vehicle deleted successfully',
      });
    });
  });

  // ============================================
  // RESTORE
  // ============================================

  describe('restore', () => {
    it('should throw NotFoundException when deleted vehicle does not exist', async () => {
      const vehicleId = '550e8400-e29b-41d4-a716-446655440000';

      prismaMock.vehicle.findFirst.mockResolvedValue(null);

      await expect(
        service.restore(vehicleId),
      ).rejects.toThrow(NotFoundException);

      expect(prismaMock.vehicle.findFirst).toHaveBeenCalledWith({
        where: {
          id: vehicleId,
          deletedAt: {
            not: null,
          },
        },
        select: {
          id: true,
        },
      });

      expect(prismaMock.vehicle.update).not.toHaveBeenCalled();
    });

    it('should restore a deleted vehicle successfully', async () => {
      const vehicleId = '550e8400-e29b-41d4-a716-446655440000';

      const mockVehicle = {
        id: vehicleId,
        deletedAt: null,
        isActive: true,
      };

      prismaMock.vehicle.findFirst.mockResolvedValue({
        id: vehicleId,
      });

      prismaMock.vehicle.update.mockResolvedValue(mockVehicle);

      const result = await service.restore(vehicleId);

      expect(prismaMock.vehicle.update).toHaveBeenCalledWith({
        where: {
          id: vehicleId,
        },
        data: {
          deletedAt: null,
          isActive: true,
        },
      });

      expect(result).toEqual(mockVehicle);
    });

    it('should throw ConflictException when restored vehicle has a duplicate active plate', async () => {
      const vehicleId = '550e8400-e29b-41d4-a716-446655440000';

      prismaMock.vehicle.findFirst.mockResolvedValue({
        id: vehicleId,
      });

      const prismaError = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed',
        {
          code: 'P2002',
          clientVersion: '6.19.3',
        },
      );

      prismaMock.vehicle.update.mockRejectedValue(prismaError);

      await expect(
        service.restore(vehicleId),
      ).rejects.toThrow(ConflictException);

      expect(prismaMock.vehicle.update).toHaveBeenCalledWith({
        where: {
          id: vehicleId,
        },
        data: {
          deletedAt: null,
          isActive: true,
        },
      });
    });
  });
});
