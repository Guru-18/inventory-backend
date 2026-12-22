import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { Public } from './auth/decorator/public.decorator';

@Controller('health')
export class AppController {
  constructor(private readonly appService: AppService) {}

  /** Used to check that the server is running; no login needed. */
  @Public()
  @Get()
  getHealth() {
    return this.appService.getHealth();
  }
}
