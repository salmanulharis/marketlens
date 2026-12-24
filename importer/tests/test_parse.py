from datetime import date
from decimal import Decimal

import pytest
from helpers import csv_lines

from marketlens_importer.models import ImportAbortedError
from marketlens_importer.parse import COLUMNS, parse_rows


def reasons_for(**changes: str) -> tuple[str, ...]:
    valid, skipped = parse_rows(csv_lines(changes))
    assert valid == []
    assert skipped[0].line == 2
    assert skipped[0].kind == "invalid"
    return skipped[0].reasons


def test_valid_row_is_parsed_exactly():
    valid, skipped = parse_rows(csv_lines({}))
    assert skipped == []
    price = valid[0].price
    assert price.trade_date == date(2026, 12, 17)
    assert price.close == Decimal("105.10")
    assert price.volume == 1000


@pytest.mark.parametrize(
    "value", ["2026-13-01", "2026-02-30", "17-12-2026", "20261217", "2026-12-17 ", "0000-01-01"]
)
def test_invalid_dates(value):
    assert reasons_for(date=value) == ("date is not a real YYYY-MM-DD date",)


@pytest.mark.parametrize("column", COLUMNS)
@pytest.mark.parametrize("value", ["", "  "])
def test_missing_fields(column, value):
    assert reasons_for(**{column: value}) == (f"{column} is missing",)


@pytest.mark.parametrize("column", ["open", "high", "low", "close"])
@pytest.mark.parametrize(
    "value", ["abc", "NaN", "Infinity", "-5", "0", "1e3", "100.123", " 100", "1_0", "12345678901"]
)
def test_invalid_prices(column, value):
    assert reasons_for(**{column: value}) == (
        f"{column} is not a positive price with up to 2 decimals",
    )


@pytest.mark.parametrize("value", ["-1", "10.5", "abc", "NaN", "1e3", "1" * 19])
def test_invalid_volumes(value):
    assert reasons_for(volume=value) == ("volume is not a whole number of 0 or more",)


def test_zero_volume_is_allowed():
    valid, _ = parse_rows(csv_lines({"volume": "0"}))
    assert valid[0].price.volume == 0


@pytest.mark.parametrize("value", ["acme", "AC ME", "ACME;"])
def test_invalid_symbols(value):
    assert reasons_for(symbol=value) == ("symbol must contain only A-Z and 0-9",)


@pytest.mark.parametrize(
    ("changes", "reason"),
    [
        ({"high": "104.00"}, "high is below another price"),
        ({"low": "101.00"}, "low is above another price"),
    ],
)
def test_impossible_price_ranges(changes, reason):
    assert reasons_for(**changes) == (reason,)


def test_every_problem_in_a_row_is_reported():
    assert len(reasons_for(date="bad", close="-5", volume="x")) == 3


def test_prices_may_all_be_equal():
    valid, _ = parse_rows(csv_lines(dict.fromkeys(["open", "high", "low", "close"], "100")))
    assert len(valid) == 1


def test_wrong_number_of_fields():
    _, skipped = parse_rows([*csv_lines(), "2026-12-17,ACME\r\n"])
    assert skipped[0].reasons == ("expected 9 fields, found 2",)


@pytest.mark.parametrize("lines", [[], ["date,symbol\r\n"]])
def test_unexpected_header_aborts(lines):
    with pytest.raises(ImportAbortedError):
        parse_rows(lines)
