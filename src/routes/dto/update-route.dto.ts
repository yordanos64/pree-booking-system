import { IsBoolean } from 'class-validator';

export class UpdateRouteDto {
  @IsBoolean()
  isActive!: boolean;
}