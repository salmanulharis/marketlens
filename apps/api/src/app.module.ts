import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BriefModule } from './brief/brief.module';
import { validateEnv } from './config/env';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { InstrumentsModule } from './instruments/instruments.module';
import { WatchlistModule } from './watchlist/watchlist.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '../../.env', validate: validateEnv }),
    DatabaseModule,
    HealthModule,
    InstrumentsModule,
    WatchlistModule,
    BriefModule,
  ],
})
export class AppModule {}
