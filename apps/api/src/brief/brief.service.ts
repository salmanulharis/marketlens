import { HttpStatus, Injectable } from '@nestjs/common';
import { ApiError } from '../http/api-error';
import { BriefRepository } from './brief.repository';
import { toBriefResponse, type BriefResponse } from './brief.response';
import { buildCards } from './engine/build-cards';

@Injectable()
export class BriefService {
  constructor(private readonly repository: BriefRepository) {}

  async getBrief(requestedDate: string | undefined): Promise<BriefResponse> {
    const date = requestedDate ? await this.checkDate(requestedDate) : await this.getLatestDate();
    const stocks = await this.repository.findWatchedStocks(date);
    return toBriefResponse(date, buildCards(stocks, date));
  }

  private async checkDate(date: string): Promise<string> {
    if (await this.repository.hasDataFor(date)) return date;
    throw new ApiError(
      HttpStatus.NOT_FOUND,
      'NO_DATA_FOR_DATE',
      `There is no market data for ${date}`,
    );
  }

  private async getLatestDate(): Promise<string> {
    const date = await this.repository.findLatestDate();
    if (date) return date;
    throw new ApiError(
      HttpStatus.NOT_FOUND,
      'NO_MARKET_DATA',
      'No market data has been imported yet',
    );
  }
}
