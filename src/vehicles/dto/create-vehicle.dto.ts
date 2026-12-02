import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';

import { VehicleType } from '@prisma/client';

export class CreateVehicleDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @IsNotEmpty({ message: 'Plate number is required.' })
  @Length(3, 15, {
    message: 'Plate number must be between 3 and 15 characters.',
  })
  plateNumber!: string;

  @IsEnum(VehicleType, {
    message: 'A valid vehicle type is required.',
  })
  type!: VehicleType;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({ message: 'Brand cannot be empty when provided.' })
  brand?: string;
}