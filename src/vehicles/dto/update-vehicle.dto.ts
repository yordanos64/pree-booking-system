import { IsBoolean, ValidateIf } from 'class-validator';
export class UpdateVehicleDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isActive?: boolean;
}