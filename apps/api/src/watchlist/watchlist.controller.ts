import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { SymbolPipe } from '../http/symbol.pipe';
import { WatchlistService, type WatchlistItem } from './watchlist.service';

@Controller('watchlist')
export class WatchlistController {
  constructor(private readonly watchlist: WatchlistService) {}

  @Get()
  list(): Promise<WatchlistItem[]> {
    return this.watchlist.list();
  }

  @Post()
  add(@Body('symbol', SymbolPipe) symbol: string): Promise<WatchlistItem> {
    return this.watchlist.add(symbol);
  }

  @Delete(':symbol')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('symbol', SymbolPipe) symbol: string): Promise<void> {
    return this.watchlist.remove(symbol);
  }
}
