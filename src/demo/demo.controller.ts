import { Controller, Get, UseGuards } from "@nestjs/common";
import { RateLimit } from "../rate-limiter/decorators/rate-limit.decorator";
import { RateLimiterGuard } from "../rate-limiter/guards/rate-limiter.guard";

@Controller('demo')
@UseGuards(RateLimiterGuard)
export class DemoController {
    @Get()
    @RateLimit({
        limit: 3,
        windowMs: 60_000
    })
    getDemo(): {message: string} {
        return {
            message: 'Request accepted'
        }
    }

    @Get('unlimited')
    getUnlimited(): { message: string } {
        return {
        message: 'This endpoint has no rate limit',
        };
    }
}