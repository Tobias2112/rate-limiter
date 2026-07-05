import { Module } from '@nestjs/common';
import { DemoController } from './demo/demo.controller';
import { RateLimiterModule } from './rate-limiter/rate-limiter.module';

@Module({
  imports: [RateLimiterModule],
  controllers: [DemoController],
})
export class AppModule {}