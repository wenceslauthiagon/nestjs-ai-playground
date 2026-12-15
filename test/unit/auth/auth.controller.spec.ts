import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from '../../../src/auth/auth.controller';
import { AuthService } from '../../../src/auth/auth.service';
import { TEST_CREDENTIALS } from '../../fixtures/auth-credentials.fixture';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: jest.Mocked<Pick<AuthService, 'login'>>;

  beforeEach(async () => {
    authService = {
      login: jest
        .fn<
          ReturnType<AuthService['login']>,
          Parameters<AuthService['login']>
        >()
        .mockResolvedValue({
          accessToken: 'token',
          tokenType: 'Bearer',
          expiresIn: '1h',
        }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authService }],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('TC0001 - should delegate login to the auth service', async () => {
    const dto = { ...TEST_CREDENTIALS };

    const result = await controller.login(dto);

    expect(authService.login).toHaveBeenCalledWith(dto);
    expect(result).toEqual({
      accessToken: 'token',
      tokenType: 'Bearer',
      expiresIn: '1h',
    });
  });
});
