import { BadRequestException } from '@nestjs/common';
import { isUUID } from 'class-validator';

export interface VehicleCursorData {
  createdAt: Date;
  id: string;
}

// Encode cursor data into Base64URL
export function encodeVehicleCursor(
  cursor: VehicleCursorData,
): string {
  const payload = {
    createdAt: cursor.createdAt.toISOString(),
    id: cursor.id,
  };

  return Buffer
    .from(JSON.stringify(payload), 'utf8')
    .toString('base64url');
}

// Decode and validate cursor token
export function decodeVehicleCursor(
  token: string,
): VehicleCursorData {
  try {
    if (!token || token.length > 512) {
      throw new Error();
    }

    const decoded = Buffer
      .from(token, 'base64url')
      .toString('utf8');

    // Ensure canonical Base64URL encoding
    if (
      Buffer.from(decoded, 'utf8').toString('base64url') !== token
    ) {
      throw new Error();
    }

    const payload: unknown = JSON.parse(decoded);

    if (
      typeof payload !== 'object' ||
      payload === null ||
      Array.isArray(payload)
    ) {
      throw new Error();
    }

    const cursor = payload as Record<string, unknown>;

    if (
      typeof cursor.createdAt !== 'string' ||
      typeof cursor.id !== 'string' ||
      !isUUID(cursor.id)
    ) {
      throw new Error();
    }

    const createdAt = new Date(cursor.createdAt);

    if (
      Number.isNaN(createdAt.getTime()) ||
      createdAt.toISOString() !== cursor.createdAt
    ) {
      throw new Error();
    }

    return {
      createdAt,
      id: cursor.id,
    };
  } catch {
    throw new BadRequestException('Invalid cursor token.');
  }
}