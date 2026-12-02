import { Type , Transform}  from "class-transformer";
import{ IsInt, IsOptional ,Max,Min,  IsBoolean, IsString,  MaxLength, IsEnum} from 'class-validator';
import { VehicleType } from '@prisma/client';


export class FindVehiclesQueryDto {
    @IsOptional()
    @Type(() =>Number)
    @IsInt()
    @Min(1)
    @Max(100)
    limit?: number;

    @IsOptional()
    @IsString()
    @MaxLength(512)
cursor?: string;
@IsOptional()
   @Transform(({ value }) =>
    value === 'true' ? true :
    value === 'false' ? false :
    value,
  )
  @IsBoolean()
  isActive?: boolean;

@IsOptional()
@IsString()
@MaxLength(15)
plateNumber?:string;
@IsOptional()
@IsEnum(VehicleType, {
  message: 'A valid vehicle type is required.',
})
type?: VehicleType;

}
