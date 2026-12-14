
import { BadRequestException, ConflictException, NotFoundException} from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { RoutesService } from '../routes.service';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateRouteDto } from '../dto/create-route.dto';
import { GetRoutesQueryDto } from '../dto/get-routes-query.dto';
import { encodeRouteCursor } from '../utils/route-cursor.util';

describe('RoutesService', () => {
  let service: RoutesService;

  const ORIGIN_ID = '11111111-1111-4111-8111-111111111111';
  const DESTINATION_ID = '22222222-2222-4222-8222-222222222222';
  const ROUTE_ID = '33333333-3333-4333-8333-333333333333';

  const prismaMock = {
    terminal: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    route: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(() => {
    jest.resetAllMocks();

    service = new RoutesService(
      prismaMock as unknown as PrismaService,
    );
  });

  // CREATE
  describe('create', () => {
    const createDto: CreateRouteDto = {
      originId: ORIGIN_ID,
      destinationId: DESTINATION_ID,
    };

    it('should create a route successfully', async () => {
      const expectedRoute = {
        id: ROUTE_ID,
        originId: ORIGIN_ID,
        destinationId: DESTINATION_ID,
        isActive: true,
      };

      prismaMock.terminal.findFirst
        .mockResolvedValueOnce({ id: ORIGIN_ID })
        .mockResolvedValueOnce({ id: DESTINATION_ID });

      prismaMock.route.findUnique.mockResolvedValue(null);

      prismaMock.route.create.mockResolvedValue(expectedRoute);

      await expect(service.create(createDto))
        .resolves.toEqual(expectedRoute);

      expect(prismaMock.terminal.findFirst).toHaveBeenCalledTimes(2);
      expect(prismaMock.route.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            originId: ORIGIN_ID,
            destinationId: DESTINATION_ID,
          },
        }),
      );
    });

    it('should reject when origin and destination are the same', async () => {
      await expect(
        service.create({
          originId: ORIGIN_ID,
          destinationId: ORIGIN_ID,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(prismaMock.terminal.findFirst).not.toHaveBeenCalled();
    });

    it('should reject when origin terminal is not found or inactive', async () => {
      prismaMock.terminal.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: DESTINATION_ID });

      await expect(service.create(createDto))
        .rejects.toThrow(NotFoundException);

      expect(prismaMock.route.create).not.toHaveBeenCalled();
    });

    it('should reject when destination terminal is not found or inactive', async () => {
      prismaMock.terminal.findFirst
        .mockResolvedValueOnce({ id: ORIGIN_ID })
        .mockResolvedValueOnce(null);

      await expect(service.create(createDto))
        .rejects.toThrow(NotFoundException);

      expect(prismaMock.route.create).not.toHaveBeenCalled();
    });

    it('should reject an existing active route', async () => {
      prismaMock.terminal.findFirst
        .mockResolvedValueOnce({ id: ORIGIN_ID })
        .mockResolvedValueOnce({ id: DESTINATION_ID });

      prismaMock.route.findUnique.mockResolvedValue({
        id: ROUTE_ID,
        isActive: true,
      });

      await expect(service.create(createDto))
        .rejects.toThrow(ConflictException);

      expect(prismaMock.route.create).not.toHaveBeenCalled();
    });

    it('should reject an existing inactive route', async () => {
      prismaMock.terminal.findFirst
        .mockResolvedValueOnce({ id: ORIGIN_ID })
        .mockResolvedValueOnce({ id: DESTINATION_ID });

      prismaMock.route.findUnique.mockResolvedValue({
        id: ROUTE_ID,
        isActive: false,
      });

      await expect(service.create(createDto))
        .rejects.toThrow(ConflictException);

      expect(prismaMock.route.create).not.toHaveBeenCalled();
    });

    it('should handle a unique constraint violation', async () => {
      prismaMock.terminal.findFirst
        .mockResolvedValueOnce({ id: ORIGIN_ID })
        .mockResolvedValueOnce({ id: DESTINATION_ID });

      prismaMock.route.findUnique.mockResolvedValue(null);

      const prismaError =
        new Prisma.PrismaClientKnownRequestError(
          'Unique constraint failed',
          {
            code: 'P2002',
            clientVersion: '6.19.3',
          },
        );

      prismaMock.route.create.mockRejectedValue(prismaError);

      await expect(service.create(createDto))
        .rejects.toThrow(ConflictException);
    });
  });

  // FIND ALL
  describe('findAll', () => {
    it('should return routes with the default limit of 10', async () => {
      prismaMock.route.findMany.mockResolvedValue([]);

      const result = await service.findAll({});

      expect(prismaMock.route.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {},
          take: 11,
          orderBy: [
            { createdAt: 'desc' },
            { id: 'desc' },
          ],
        }),
      );

      expect(result).toEqual({
        data: [],
        pagination: {
          limit: 10,
          hasNextPage: false,
          nextCursor: null,
        },
      });
    });

    it('should filter routes by origin, destination and active status', async () => {
      const query: GetRoutesQueryDto = {
        originId: ORIGIN_ID,
        destinationId: DESTINATION_ID,
        isActive: false,
        limit: 5,
      };

      prismaMock.route.findMany.mockResolvedValue([]);

      await service.findAll(query);

      expect(prismaMock.route.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            originId: ORIGIN_ID,
            destinationId: DESTINATION_ID,
            isActive: false,
          },
          take: 6,
        }),
      );
    });

    it('should return the next cursor when more routes exist', async () => {
      const date1 = new Date('2026-01-01T10:00:00.000Z');
      const date2 = new Date('2026-01-02T10:00:00.000Z');
      const date3 = new Date('2026-01-03T10:00:00.000Z');

      const routes = [
        { id: 'a', createdAt: date3 },
        { id: 'b', createdAt: date2 },
        { id: 'c', createdAt: date1 },
      ];

      prismaMock.route.findMany.mockResolvedValue(routes);

      const result = await service.findAll({
        limit: 2,
      });

      expect(result.data).toHaveLength(2);
      expect(result.pagination.hasNextPage).toBe(true);

      expect(result.pagination.nextCursor).toBe(
        encodeRouteCursor({
          createdAt: date2,
          id: 'b',
        }),
      );
    });

    it('should return null nextCursor when no more routes exist', async () => {
      prismaMock.route.findMany.mockResolvedValue([
        { id: ROUTE_ID, createdAt: new Date() },
      ]);

      const result = await service.findAll({ limit: 10 });

      expect(result.pagination.hasNextPage).toBe(false);
      expect(result.pagination.nextCursor).toBeNull();
    });

    it('should apply decoded cursor conditions', async () => {
      const createdAt = new Date('2026-01-01T10:00:00.000Z');

      const cursor = encodeRouteCursor({
        createdAt,
        id: ROUTE_ID,
      });

      prismaMock.route.findMany.mockResolvedValue([]);

      await service.findAll({ cursor });

      expect(prismaMock.route.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [
              { createdAt: { lt: createdAt } },
              {
                createdAt,
                id: { lt: ROUTE_ID },
              },
            ],
          },
        }),
      );
    });

    it('should reject an invalid cursor', async () => {
      await expect(
        service.findAll({ cursor: 'invalid-cursor' }),
      ).rejects.toThrow(BadRequestException);

      expect(prismaMock.route.findMany).not.toHaveBeenCalled();
    });
  });

  // FIND ONE
  describe('findOne', () => {
    it('should return a route when found', async () => {
      const expectedRoute = {
        id: ROUTE_ID,
        originId: ORIGIN_ID,
        destinationId: DESTINATION_ID,
        isActive: true,
      };

      prismaMock.route.findUnique.mockResolvedValue(expectedRoute);

      await expect(service.findOne(ROUTE_ID))
        .resolves.toEqual(expectedRoute);
    });

    it('should throw NotFoundException when route does not exist', async () => {
      prismaMock.route.findUnique.mockResolvedValue(null);

      await expect(service.findOne(ROUTE_ID))
        .rejects.toThrow(NotFoundException);
    });
  });

  // UPDATE
  describe('update', () => {
    it('should deactivate an existing route', async () => {
      prismaMock.route.findUnique.mockResolvedValue({
        id: ROUTE_ID,
        isActive: true,
        originId: ORIGIN_ID,
        destinationId: DESTINATION_ID,
      });

      prismaMock.route.update.mockResolvedValue({
        id: ROUTE_ID,
        isActive: false,
      });

      const result = await service.update(ROUTE_ID, {
        isActive: false,
      });

      expect(result.isActive).toBe(false);
      expect(prismaMock.terminal.findMany).not.toHaveBeenCalled();
    });

    it('should reactivate a route when both terminals are active', async () => {
      prismaMock.route.findUnique.mockResolvedValue({
        id: ROUTE_ID,
        isActive: false,
        originId: ORIGIN_ID,
        destinationId: DESTINATION_ID,
      });

      prismaMock.terminal.findMany.mockResolvedValue([
        { id: ORIGIN_ID },
        { id: DESTINATION_ID },
      ]);

      prismaMock.route.update.mockResolvedValue({
        id: ROUTE_ID,
        isActive: true,
      });

      const result = await service.update(ROUTE_ID, {
        isActive: true,
      });

      expect(result.isActive).toBe(true);
      expect(prismaMock.terminal.findMany).toHaveBeenCalledTimes(1);
    });

    it('should reject reactivation when a terminal is inactive or deleted', async () => {
      prismaMock.route.findUnique.mockResolvedValue({
        id: ROUTE_ID,
        isActive: false,
        originId: ORIGIN_ID,
        destinationId: DESTINATION_ID,
      });

      prismaMock.terminal.findMany.mockResolvedValue([
        { id: ORIGIN_ID },
      ]);

      await expect(
        service.update(ROUTE_ID, { isActive: true }),
      ).rejects.toThrow(BadRequestException);

      expect(prismaMock.route.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when updating a missing route', async () => {
      prismaMock.route.findUnique.mockResolvedValue(null);

      await expect(
        service.update(ROUTE_ID, { isActive: false }),
      ).rejects.toThrow(NotFoundException);

      expect(prismaMock.route.update).not.toHaveBeenCalled();
    });
  });
});
 