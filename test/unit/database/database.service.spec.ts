const mockPoolInstance = {
  query: jest.fn().mockResolvedValue({ rows: [] }),
  end: jest.fn().mockResolvedValue(undefined),
};

jest.mock('pg', () => ({
  Pool: jest.fn(() => mockPoolInstance),
}));

import { Pool } from 'pg';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { DatabaseService } from '../../../src/database/database.service';

function createConfig(values: Record<string, unknown>): ConfigService {
  return {
    get: (key: string) => values[key],
    getOrThrow: (key: string) => {
      const value = values[key];
      if (value === undefined) throw new Error(`Missing config: ${key}`);
      return value;
    },
  } as unknown as ConfigService;
}

describe('DatabaseService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('TC0001 - should keep the pool disconnected without DATABASE_URL', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DatabaseService,
        { provide: ConfigService, useValue: createConfig({}) },
      ],
    }).compile();
    const service = module.get(DatabaseService);

    expect(service.pool).toBeUndefined();
    await expect(service.onModuleInit()).resolves.toBeUndefined();
    await expect(service.onModuleDestroy()).resolves.toBeUndefined();
    expect(Pool).not.toHaveBeenCalled();
  });

  it('TC0002 - should create the pool and initialize the schema', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DatabaseService,
        {
          provide: ConfigService,
          useValue: createConfig({
            DATABASE_URL: 'postgres://user:pass@localhost:5432/db',
            DATABASE_POOL_MAX: 5,
            DATABASE_IDLE_TIMEOUT_MS: 1000,
            DATABASE_CONNECTION_TIMEOUT_MS: 2000,
            DATABASE_APPLICATION_NAME: 'test-app',
          }),
        },
      ],
    }).compile();
    const service = module.get(DatabaseService);

    expect(Pool).toHaveBeenCalledWith({
      connectionString: 'postgres://user:pass@localhost:5432/db',
      max: 5,
      idleTimeoutMillis: 1000,
      connectionTimeoutMillis: 2000,
      application_name: 'test-app',
    });

    await service.onModuleInit();
    expect(mockPoolInstance.query).toHaveBeenCalledTimes(5);

    await service.onModuleDestroy();
    expect(mockPoolInstance.end).toHaveBeenCalled();
  });

  it('TC0003 - should fail fast when pool settings are missing', async () => {
    const creating = Test.createTestingModule({
      providers: [
        DatabaseService,
        {
          provide: ConfigService,
          useValue: createConfig({
            DATABASE_URL: 'postgres://user:pass@localhost:5432/db',
          }),
        },
      ],
    }).compile();

    await expect(creating).rejects.toThrow(/DATABASE_POOL_MAX/);
  });
});
