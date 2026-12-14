import { IsUUID } from 'class-validator';

export class CreateRouteDto {
  @IsUUID('4')
  originId!: string;

  @IsUUID('4')
  destinationId!: string;
}