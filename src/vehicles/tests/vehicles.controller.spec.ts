
import { Test, TestingModule } from '@nestjs/testing';
import { VehiclesController } from '../vehicles.controller';
import { VehiclesService } from '../vehicles.service';
import { CreateVehicleDto } from '../dto/create-vehicle.dto';
import { FindVehiclesQueryDto } from '../dto/find-vehicles-query.dto';
import { VehicleType } from '@prisma/client';

describe('VehiclesController', () => {
  let controller: VehiclesController;
  let vehiclesService: {
    create: jest.Mock;
    findAll: jest.Mock;
    findOne: jest.Mock;
  };

  beforeEach(async () => {
    vehiclesService = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [VehiclesController],
      providers: [
        {
          provide: VehiclesService,
          useValue: vehiclesService,
        },
      ],
    }).compile();

    controller = module.get<VehiclesController>(VehiclesController);
  });

  describe('create', () => {
    it('should create a vehicle and return the result', async () => {
      const dto: CreateVehicleDto = {
        plateNumber: 'AA-12345',
        brand: 'Toyota',
        type: VehicleType.MINIBUS_12,
      };

      const result = {
        id: 'vehicle-1',
        plateNumber: 'AA-12345',
        type: VehicleType.MINIBUS_12,
        brand: 'Toyota',
        capacity: 12,
      };

      vehiclesService.create.mockResolvedValue(result);

      await expect(controller.create(dto)).resolves.toEqual(result);

      expect(vehiclesService.create).toHaveBeenCalledWith(dto);
      expect(vehiclesService.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('findAll', () => {
    it('should return vehicles with pagination', async () => {
      const query: FindVehiclesQueryDto = {
        limit: 10,
      };

      const result = {
        data: [
          {
            id: 'vehicle-1',
            plateNumber: 'AA-12345',
            type: VehicleType.MINIBUS_12,
            capacity: 12,
          },
        ],
        pagination: {
          limit: 10,
          hasNextPage: false,
          nextCursor: null,
        },
      };

      vehiclesService.findAll.mockResolvedValue(result);

      await expect(controller.findAll(query)).resolves.toEqual(result);

      expect(vehiclesService.findAll).toHaveBeenCalledWith(query);
      expect(vehiclesService.findAll).toHaveBeenCalledTimes(1);
    });
  });

  describe('findOne', () => {
    it('should return a vehicle by ID', async () => {
      const id = 'vehicle-1';

      const result = {
        id,
        plateNumber: 'AA-12345',
        type: VehicleType.MINIBUS_12,
        capacity: 12,
        brand: 'Toyota',
      };

      vehiclesService.findOne.mockResolvedValue(result);

      await expect(controller.findOne(id)).resolves.toEqual(result);

      expect(vehiclesService.findOne).toHaveBeenCalledWith(id);
      expect(vehiclesService.findOne).toHaveBeenCalledTimes(1);
    });
  });
});
