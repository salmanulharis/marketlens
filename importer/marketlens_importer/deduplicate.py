"""Step 2: allow one row per stock and date. Only rows that passed validation reach this step."""

from collections import defaultdict

from .models import ImportAbortedError, Instrument, SkippedRow, SourceRow


def remove_duplicates(rows: list[SourceRow]) -> tuple[list[SourceRow], list[SkippedRow]]:
    groups: defaultdict[tuple, list[SourceRow]] = defaultdict(list)
    for row in rows:
        groups[(row.price.symbol, row.price.trade_date)].append(row)

    kept: list[SourceRow] = []
    skipped: list[SkippedRow] = []
    for group in groups.values():
        first, *others = group
        if all(row.price == first.price for row in others):
            kept.append(first)
            reason = f"identical to line {first.line}"
            skipped += [skip(row, "duplicate", reason) for row in others]
        else:
            # The file is not in date order, so neither the first nor the last row is
            # known to be right. Rejecting all of them avoids guessing.
            lines = ", ".join(str(row.line) for row in group)
            skipped += [skip(row, "conflict", f"lines {lines} disagree") for row in group]
    return kept, skipped


def collect_instruments(rows: list[SourceRow]) -> list[Instrument]:
    instruments: dict[str, Instrument] = {}
    for row in rows:
        known = instruments.setdefault(row.instrument.symbol, row.instrument)
        if known != row.instrument:
            raise ImportAbortedError(
                f"line {row.line}: {known.symbol} has more than one name or sector"
            )
    return list(instruments.values())


def skip(row: SourceRow, kind: str, reason: str) -> SkippedRow:
    return SkippedRow(row.line, kind, row.price.symbol, row.price.trade_date.isoformat(), (reason,))
