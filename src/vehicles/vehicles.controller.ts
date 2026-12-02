import { Body, Controller, Post,Get , Query ,Param} from '@nestjs/common';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { VehiclesService } from './vehicles.service';
import { FindVehiclesQueryDto } from './dto/find-vehicles-query.dto';

@Controller('vehicles')
export class VehiclesController {
  constructor(
    private readonly vehiclesService: VehiclesService,
  ) {}

  @Post()
  create(@Body() dto: CreateVehicleDto) {
    return this.vehiclesService.create(dto);
  }
@Get()
findAll(@Query() query:FindVehiclesQueryDto){
  return this.vehiclesService.findAll(query)
}
@Get(':id')
findOne(@Param('id') id: string) {
  return this.vehiclesService.findOne(id);
}
}