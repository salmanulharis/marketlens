"""Step 1: read the CSV and check every row on its own. Bad rows are rejected, never repaired."""

import csv
import re
from collections.abc import Iterable
from datetime import date
from decimal import Decimal

from .models import ImportAbortedError, Instrument, Price, SkippedRow, SourceRow

COLUMNS = ["date", "symbol", "name", "sector", "open", "high", "low", "close", "volume"]
PRICE_COLUMNS = ("open", "high", "low", "close")

# These patterns also rule out NaN, Infinity, exponents, signs and stray spaces, and keep
# values inside the database column sizes.
DATE_PATTERN = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")
SYMBOL_PATTERN = re.compile(r"[A-Z0-9]+")
PRICE_PATTERN = re.compile(r"[0-9]{1,10}(\.[0-9]{1,2})?")
VOLUME_PATTERN = re.compile(r"[0-9]{1,18}")


def parse_rows(lines: Iterable[str]) -> tuple[list[SourceRow], list[SkippedRow]]:
    reader = csv.reader(lines, strict=True)
    header = next(reader, None)
    if header != COLUMNS:
        raise ImportAbortedError(f"expected columns {COLUMNS}, found {header}")

    valid: list[SourceRow] = []
    skipped: list[SkippedRow] = []
    for fields in reader:
        if len(fields) != len(COLUMNS):
            reason = f"expected {len(COLUMNS)} fields, found {len(fields)}"
            skipped.append(SkippedRow(reader.line_num, "invalid", "", "", (reason,)))
            continue
        raw = dict(zip(COLUMNS, fields, strict=True))
        reasons = find_problems(raw)
        if reasons:
            skipped.append(
                SkippedRow(reader.line_num, "invalid", raw["symbol"], raw["date"], tuple(reasons))
            )
        else:
            valid.append(to_source_row(reader.line_num, raw))
    return valid, skipped


def find_problems(raw: dict[str, str]) -> list[str]:
    problems = [f"{column} is missing" for column in COLUMNS if not raw[column].strip()]
    if problems:
        return problems

    if not is_real_date(raw["date"]):
        problems.append("date is not a real YYYY-MM-DD date")
    if not SYMBOL_PATTERN.fullmatch(raw["symbol"]):
        problems.append("symbol must contain only A-Z and 0-9")

    bad_prices = [column for column in PRICE_COLUMNS if not is_price(raw[column])]
    problems += [f"{column} is not a positive price with up to 2 decimals" for column in bad_prices]
    if not bad_prices:
        problems += find_range_problems(*(Decimal(raw[column]) for column in PRICE_COLUMNS))

    if not VOLUME_PATTERN.fullmatch(raw["volume"]):
        problems.append("volume is not a whole number of 0 or more")
    return problems


def find_range_problems(open_: Decimal, high: Decimal, low: Decimal, close: Decimal) -> list[str]:
    problems = []
    if high < max(open_, low, close):
        problems.append("high is below another price")
    if low > min(open_, high, close):
        problems.append("low is above another price")
    return problems


def is_real_date(value: str) -> bool:
    if not DATE_PATTERN.fullmatch(value):
        return False
    try:
        date.fromisoformat(value)
    except ValueError:
        return False
    return True


def is_price(value: str) -> bool:
    return PRICE_PATTERN.fullmatch(value) is not None and Decimal(value) > 0


def to_source_row(line: int, raw: dict[str, str]) -> SourceRow:
    return SourceRow(
        line=line,
        instrument=Instrument(raw["symbol"], raw["name"], raw["sector"]),
        price=Price(
            symbol=raw["symbol"],
            trade_date=date.fromisoformat(raw["date"]),
            open=Decimal(raw["open"]),
            high=Decimal(raw["high"]),
            low=Decimal(raw["low"]),
            close=Decimal(raw["close"]),
            volume=int(raw["volume"]),
        ),
    )
