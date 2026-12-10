import { Global, Module } from '@nestjs/common';
import { DatabaseService } from './database.service';
import { POSTGRES_POOL } from './database.constants';

@Global()
@Module({
  providers: [
    DatabaseService,
    {
      provide: POSTGRES_POOL,
      useFactory: (database: DatabaseService) => database.pool,
      inject: [DatabaseService],
    },
  ],
  exports: [DatabaseService, POSTGRES_POOL],
})
export class DatabaseModule {}
