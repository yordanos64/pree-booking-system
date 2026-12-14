
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

import { CreateRouteDto } from './dto/create-route.dto';
import { GetRoutesQueryDto } from './dto/get-routes-query.dto';
import { UpdateRouteDto } from './dto/update-route.dto';

import { handlePrismaError } from '../common/utils/prisma-error.util';

import {
  decodeRouteCursor,
  encodeRouteCursor,
} from './utils/route-cursor.util';

@Injectable()
export class RoutesService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // CREATE ROUTE
  async create(dto: CreateRouteDto) {
    try {
      // 1. Extract origin and destination
      const { originId, destinationId } = dto;

      // 2. Validate origin and destination are different
      if (originId === destinationId) {
        throw new BadRequestException(
          'Origin and destination cannot be the same terminal.',
        );
      }

      // 3. Check both terminals concurrently
      const [origin, destination] = await Promise.all([
        this.prisma.terminal.findFirst({
          where: {
            id: originId,
            isActive: true,
            deletedAt: null,
          },
          select: {
            id: true,
          },
        }),

        this.prisma.terminal.findFirst({
          where: {
            id: destinationId,
            isActive: true,
            deletedAt: null,
          },
          select: {
            id: true,
          },
        }),
      ]);

      if (!origin) {
        throw new NotFoundException(
          'Origin terminal not found or inactive.',
        );
      }

      if (!destination) {
        throw new NotFoundException(
          'Destination terminal not found or inactive.',
        );
      }

      // 4. Check for an existing route
      const existingRoute = await this.prisma.route.findUnique({
        where: {
          originId_destinationId: {
            originId,
            destinationId,
          },
        },
        select: {
          id: true,
          isActive: true,
        },
      });

      if (existingRoute) {
        throw new ConflictException(
          existingRoute.isActive
            ? 'This route already exists.'
            : 'This route already exists but is inactive. Reactivate it instead.',
        );
      }

      // 5. Create route
      return await this.prisma.route.create({
        data: {
          originId,
          destinationId,
        },
        select: {
          id: true,
          originId: true,
          destinationId: true,
          isActive: true,
          createdAt: true,

          origin: {
            select: {
              id: true,
              name: true,
              location: true,
            },
          },

          destination: {
            select: {
              id: true,
              name: true,
              location: true,
            },
          },
        },
      });
    } catch (error) {
      handlePrismaError(error);
    }
  }

  // GET ALL ROUTES WITH FILTERING AND CURSOR PAGINATION
  async findAll(query: GetRoutesQueryDto) {
    try {
      // 1. Set default limit
      const limit = query.limit ?? 10;

      // 2. Build database filters
      const where: Prisma.RouteWhereInput = {};

      if (query.originId !== undefined) {
        where.originId = query.originId;
      }

      if (query.destinationId !== undefined) {
        where.destinationId = query.destinationId;
      }

      if (query.isActive !== undefined) {
        where.isActive = query.isActive;
      }

      // 3. Decode cursor when provided
      const cursorData =
        query.cursor !== undefined
          ? decodeRouteCursor(query.cursor)
          : undefined;

      // 4. Apply cursor conditions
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

      // 5. Fetch limit + 1 records
      const routes = await this.prisma.route.findMany({
        where,

        take: limit + 1,

        orderBy: [
          { createdAt: 'desc' },
          { id: 'desc' },
        ],

        select: {
          id: true,
          originId: true,
          destinationId: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,

          origin: {
            select: {
              id: true,
              name: true,
              location: true,
            },
          },

          destination: {
            select: {
              id: true,
              name: true,
              location: true,
            },
          },

          _count: {
            select: {
              trips: true,
            },
          },
        },
      });

      // 6. Determine whether another page exists
      const hasNextPage = routes.length > limit;

      // 7. Remove extra record
      const data = hasNextPage
        ? routes.slice(0, limit)
        : routes;

      // 8. Get last returned route
      const lastRoute = data[data.length - 1];

      // 9. Generate next cursor
      const nextCursor =
        hasNextPage && lastRoute
          ? encodeRouteCursor({
              createdAt: lastRoute.createdAt,
              id: lastRoute.id,
            })
          : null;

      // 10. Return response
      return {
        data,
        pagination: {
          limit,
          hasNextPage,
          nextCursor,
        },
      };
    } catch (error) {
      handlePrismaError(error);
    }
  }

  // GET ONE ROUTE
  async findOne(id: string) {
    try {
      const route = await this.prisma.route.findUnique({
        where: {
          id,
        },
        select: {
          id: true,
          originId: true,
          destinationId: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,

          origin: {
            select: {
              id: true,
              name: true,
              location: true,
            },
          },

          destination: {
            select: {
              id: true,
              name: true,
              location: true,
            },
          },

          _count: {
            select: {
              trips: true,
            },
          },
        },
      });

      if (!route) {
        throw new NotFoundException(
          `Route with ID ${id} not found.`,
        );
      }

      return route;
    } catch (error) {
      handlePrismaError(error);
    }
  }

  // ACTIVATE OR DEACTIVATE ROUTE
  async update(id: string, dto: UpdateRouteDto) {
    try {
      // 1. Check route existence
      const route = await this.prisma.route.findUnique({
        where: {
          id,
        },
        select: {
          id: true,
          isActive: true,
          originId: true,
          destinationId: true,
        },
      });

      if (!route) {
        throw new NotFoundException(
          `Route with ID ${id} not found.`,
        );
      }

      // 2. Validate terminals before reactivation
      if (dto.isActive && !route.isActive) {
        const activeTerminals =
          await this.prisma.terminal.findMany({
            where: {
              id: {
                in: [route.originId, route.destinationId],
              },
              isActive: true,
              deletedAt: null,
            },
            select: {
              id: true,
            },
          });

        if (activeTerminals.length !== 2) {
          throw new BadRequestException(
            'Cannot activate route because one or both terminals are inactive or deleted.',
          );
        }
      }

      // 3. Update route status
      return await this.prisma.route.update({
        where: {
          id,
        },
        data: {
          isActive: dto.isActive,
        },
        select: {
          id: true,
          originId: true,
          destinationId: true,
          isActive: true,
          updatedAt: true,

          origin: {
            select: {
              id: true,
              name: true,
              location: true,
            },
          },

          destination: {
            select: {
              id: true,
              name: true,
              location: true,
            },
          },
        },
      });
    } catch (error) {
      handlePrismaError(error);
    }
  }
}
