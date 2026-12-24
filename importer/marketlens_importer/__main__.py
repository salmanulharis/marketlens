"""Usage: python -m marketlens_importer path/to/file.csv (needs DATABASE_URL)."""

import csv
import json
import os
import sys

import psycopg

from .deduplicate import collect_instruments, remove_duplicates
from .load import LoadResult, load
from .models import ImportAbortedError, SkippedRow
from .parse import parse_rows


def main(arguments: list[str]) -> int:
    database_url = os.environ.get("DATABASE_URL")
    if len(arguments) != 1 or not database_url:
        log("error", "bad_usage", message=__doc__)
        return 2
    try:
        run_import(arguments[0], database_url)
    except (ImportAbortedError, OSError, UnicodeDecodeError, csv.Error, psycopg.Error) as error:
        log("error", "import_failed", message=str(error))
        return 1
    return 0


def run_import(csv_path: str, database_url: str) -> None:
    with open(csv_path, encoding="utf-8-sig", newline="") as file:
        valid, invalid = parse_rows(file)
    kept, repeated = remove_duplicates(valid)
    skipped = sorted(invalid + repeated, key=lambda row: row.line)
    log_skipped(skipped)
    if not kept:
        raise ImportAbortedError("the file has no usable rows")

    instruments = collect_instruments(valid)
    with psycopg.connect(database_url, connect_timeout=15) as connection:
        result = load(connection, instruments, [row.price for row in kept])
    log_stored_conflicts(result)
    log_summary(csv_path, len(valid) + len(invalid), len(kept), skipped, result)


def log_skipped(skipped: list[SkippedRow]) -> None:
    for row in skipped:
        log(
            "warning",
            "row_skipped",
            line=row.line,
            kind=row.kind,
            symbol=row.symbol,
            date=row.trade_date,
            reasons=row.reasons,
        )


def log_stored_conflicts(result: LoadResult) -> None:
    for instrument in result.instrument_conflicts:
        log("warning", "stored_instrument_kept", symbol=instrument.symbol)
    for price in result.price_conflicts:
        log("warning", "stored_price_kept", symbol=price.symbol, date=price.trade_date.isoformat())


def log_summary(
    csv_path: str, rows_read: int, usable: int, skipped: list[SkippedRow], result: LoadResult
) -> None:
    kinds = [row.kind for row in skipped]
    log(
        "info",
        "import_finished",
        file=os.path.basename(csv_path),
        rows_read=rows_read,
        rows_usable=usable,
        skipped_invalid=kinds.count("invalid"),
        skipped_duplicate=kinds.count("duplicate"),
        skipped_conflict=kinds.count("conflict"),
        instruments_inserted=result.instruments_inserted,
        prices_inserted=result.prices_inserted,
        prices_unchanged=result.prices_unchanged,
        stored_values_kept=len(result.price_conflicts) + len(result.instrument_conflicts),
    )


def log(level: str, event: str, **details: object) -> None:
    print(json.dumps({"level": level, "event": event, **details}), flush=True)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
