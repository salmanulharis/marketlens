import { Controller, Get, Query } from '@nestjs/common';
import { OptionalDatePipe } from '../http/date.pipe';
import type { BriefResponse } from './brief.response';
import { BriefService } from './brief.service';

@Controller('brief')
export class BriefController {
  constructor(private readonly brief: BriefService) {}

  @Get()
  getBrief(@Query('date', OptionalDatePipe) date: string | undefined): Promise<BriefResponse> {
    return this.brief.getBrief(date);
  }
}
