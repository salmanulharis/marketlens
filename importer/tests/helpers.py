from pathlib import Path

from marketlens_importer.parse import COLUMNS

ROOT = Path(__file__).parents[2]
SAMPLE_CSV = ROOT / "data" / "mini_morning_brief_sample_data.csv"

GOOD_ROW = {
    "date": "2026-12-17",
    "symbol": "ACME",
    "name": "Acme Ltd",
    "sector": "IT",
    "open": "100.00",
    "high": "110.50",
    "low": "95.25",
    "close": "105.10",
    "volume": "1000",
}


def csv_lines(*rows: dict[str, str]) -> list[str]:
    """Each argument lists only the fields that differ from GOOD_ROW."""
    lines = [",".join(COLUMNS)]
    lines += [",".join({**GOOD_ROW, **row}[column] for column in COLUMNS) for row in rows]
    return [line + "\r\n" for line in lines]
