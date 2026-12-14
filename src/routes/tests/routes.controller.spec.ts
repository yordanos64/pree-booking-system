
import { RoutesController } from '../routes.controller';
import { RoutesService } from '../routes.service';

describe('RoutesController', () => {
  let controller: RoutesController;

  const routesServiceMock = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
  };

  beforeEach(() => {
    jest.resetAllMocks();

    controller = new RoutesController(
      routesServiceMock as unknown as RoutesService,
    );
  });

  describe('create', () => {
    it('should pass the DTO to the service', async () => {
      const dto = {
        originId: '11111111-1111-4111-8111-111111111111',
        destinationId: '22222222-2222-4222-8222-222222222222',
      };

      const expectedRoute = { id: 'route-1' };

      routesServiceMock.create.mockResolvedValue(expectedRoute);

      await expect(controller.create(dto)).resolves.toEqual(expectedRoute);

      expect(routesServiceMock.create).toHaveBeenCalledWith(dto);
    });
  });

  describe('findAll', () => {
    it('should pass query filters to the service', async () => {
      const query = {
        isActive: true,
        limit: 10,
      };

      routesServiceMock.findAll.mockResolvedValue({ data: [] });

      await controller.findAll(query);

      expect(routesServiceMock.findAll).toHaveBeenCalledWith(query);
    });
  });

  describe('findOne', () => {
    it('should pass the route ID to the service', async () => {
      const id = '33333333-3333-4333-8333-333333333333';

      routesServiceMock.findOne.mockResolvedValue({ id });

      await controller.findOne(id);

      expect(routesServiceMock.findOne).toHaveBeenCalledWith(id);
    });
  });

  describe('update', () => {
    it('should pass the ID and update DTO to the service', async () => {
      const id = '33333333-3333-4333-8333-333333333333';
      const dto = { isActive: false };

      routesServiceMock.update.mockResolvedValue({
        id,
        isActive: false,
      });

      await controller.update(id, dto);

      expect(routesServiceMock.update).toHaveBeenCalledWith(id, dto);
    });
  });
});
