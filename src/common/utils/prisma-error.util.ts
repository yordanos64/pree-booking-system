
import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

const logger = new Logger('PrismaError');

export function handlePrismaError(error: unknown): never {
  // Log diagnostic information without exposing database details to API clients.
  logger.debug('Prisma error diagnostic', {
    name: error instanceof Error ? error.name : typeof error,
    constructor:
      error instanceof Error ? error.constructor.name : undefined,
    code:
      typeof error === 'object' && error !== null && 'code' in error
        ? error.code
        : undefined,
    isKnownRequestError:
      error instanceof Prisma.PrismaClientKnownRequestError,
  });

  // Prisma query validation errors usually indicate a server-side issue.
  if (error instanceof Prisma.PrismaClientValidationError) {
    logger.error('Prisma query validation failed', error.stack);

    throw new InternalServerErrorException(
      {
        code: 'INTERNAL_SERVER_ERROR',
        key: 'errors.internal_server_error',
        message: 'የውስጥ የሲስተም ችግር አጋጥሟል።',
      },
      { cause: error },
    );
  }

  // Preserve non-Prisma errors for the appropriate exception layer.
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    throw error;
  }

  switch (error.code) {
    case 'P2002':
      logger.warn(`Unique constraint violation [${error.code}]`);

      throw new ConflictException({
        code: 'UNIQUE_CONSTRAINT',
        key: 'errors.unique_constraint',
        message: 'ይህ መረጃ አስቀድሞ ተመዝግቧል።',
      });

    case 'P2025':
      logger.warn(`Record not found [${error.code}]`);

      throw new NotFoundException({
        code: 'RECORD_NOT_FOUND',
        key: 'errors.record_not_found',
        message: 'የተጠየቀው መዝገብ አልተገኘም።',
      });

    case 'P2000':
      logger.warn(`Value too long [${error.code}]`);

      throw new BadRequestException({
        code: 'VALUE_TOO_LONG',
        key: 'errors.value_too_long',
        message: 'የቀረበው መረጃ ከተፈቀደው ርዝመት በላይ ነው።',
      });

    case 'P2021':
    case 'P2022':
      logger.error(
        `Database schema mismatch [${error.code}]`,
        error.stack,
      );

      throw new InternalServerErrorException(
        {
          code: 'DATABASE_OUT_OF_SYNC',
          key: 'errors.internal_server_error',
          message: 'የውስጥ የሲስተም ችግር አጋጥሟል።',
        },
        { cause: error },
      );

    default:
      logger.error(
        `Unhandled Prisma error [${error.code}]`,
        error.stack,
      );

      throw new InternalServerErrorException(
        {
          code: 'INTERNAL_SERVER_ERROR',
          key: 'errors.internal_server_error',
          message: 'የውስጥ የሲስተም ችግር አጋጥሟል።',
        },
        { cause: error },
      );
  }
}
