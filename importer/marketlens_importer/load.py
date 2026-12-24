"""Step 3: add new rows in one transaction. Stored rows are never changed or deleted."""

from dataclasses import dataclass

import psycopg
from psycopg.rows import class_row

from .models import Instrument, Price


@dataclass(frozen=True)
class LoadResult:
    instruments_inserted: int
    prices_inserted: int
    prices_unchanged: int
    instrument_conflicts: list[Instrument]
    price_conflicts: list[Price]


def load(
    connection: psycopg.Connection, instruments: list[Instrument], prices: list[Price]
) -> LoadResult:
    with connection.transaction():
        # Makes a second import wait, so its comparison below cannot be out of date.
        # Readers are not blocked.
        connection.execute("LOCK TABLE instruments, daily_prices IN SHARE ROW EXCLUSIVE MODE")

        stored_instruments = fetch_instruments(connection)
        stored_prices = fetch_prices(connection)
        new_instruments = [i for i in instruments if i.symbol not in stored_instruments]
        new_prices = [p for p in prices if price_key(p) not in stored_prices]
        insert_instruments(connection, new_instruments)
        insert_prices(connection, new_prices)

    instrument_conflicts = [i for i in instruments if stored_instruments.get(i.symbol, i) != i]
    price_conflicts = [p for p in prices if stored_prices.get(price_key(p), p) != p]
    return LoadResult(
        instruments_inserted=len(new_instruments),
        prices_inserted=len(new_prices),
        prices_unchanged=len(prices) - len(new_prices) - len(price_conflicts),
        instrument_conflicts=instrument_conflicts,
        price_conflicts=price_conflicts,
    )


def price_key(price: Price) -> tuple:
    return price.symbol, price.trade_date


def fetch_instruments(connection: psycopg.Connection) -> dict[str, Instrument]:
    with connection.cursor(row_factory=class_row(Instrument)) as cursor:
        rows = cursor.execute("SELECT symbol, name, sector FROM instruments")
        return {row.symbol: row for row in rows}


def fetch_prices(connection: psycopg.Connection) -> dict[tuple, Price]:
    with connection.cursor(row_factory=class_row(Price)) as cursor:
        rows = cursor.execute(
            "SELECT symbol, trade_date, open, high, low, close, volume FROM daily_prices"
        )
        return {price_key(row): row for row in rows}


def insert_instruments(connection: psycopg.Connection, instruments: list[Instrument]) -> None:
    with connection.cursor() as cursor:
        cursor.executemany(
            "INSERT INTO instruments (symbol, name, sector) VALUES (%s, %s, %s)",
            [(i.symbol, i.name, i.sector) for i in instruments],
        )


def insert_prices(connection: psycopg.Connection, prices: list[Price]) -> None:
    with connection.cursor() as cursor:
        cursor.executemany(
            """
            INSERT INTO daily_prices (symbol, trade_date, open, high, low, close, volume)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            [(p.symbol, p.trade_date, p.open, p.high, p.low, p.close, p.volume) for p in prices],
        )
