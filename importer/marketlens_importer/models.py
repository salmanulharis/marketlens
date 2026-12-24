from dataclasses import dataclass
from datetime import date
from decimal import Decimal


class ImportAbortedError(Exception):
    """The file as a whole cannot be trusted, so nothing is imported."""


@dataclass(frozen=True)
class Instrument:
    symbol: str
    name: str
    sector: str


@dataclass(frozen=True)
class Price:
    symbol: str
    trade_date: date
    open: Decimal
    high: Decimal
    low: Decimal
    close: Decimal
    volume: int


@dataclass(frozen=True)
class SourceRow:
    line: int
    instrument: Instrument
    price: Price


@dataclass(frozen=True)
class SkippedRow:
    line: int
    kind: str  # "invalid", "duplicate" or "conflict"
    symbol: str
    trade_date: str
    reasons: tuple[str, ...]
