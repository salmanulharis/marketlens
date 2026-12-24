import pytest
from helpers import csv_lines

from marketlens_importer.deduplicate import collect_instruments, remove_duplicates
from marketlens_importer.models import ImportAbortedError
from marketlens_importer.parse import parse_rows


def process(*rows: dict[str, str]):
    valid, invalid = parse_rows(csv_lines(*rows))
    kept, repeated = remove_duplicates(valid)
    return [row.line for row in kept], [(row.line, row.kind) for row in invalid + repeated]


def test_identical_rows_keep_the_first():
    assert process({}, {}, {}) == ([2], [(3, "duplicate"), (4, "duplicate")])


def test_trailing_zeros_are_not_a_difference():
    assert process({"close": "105.10"}, {"close": "105.1"}) == ([2], [(3, "duplicate")])


@pytest.mark.parametrize("order", [("105.10", "106", "105.10"), ("106", "105.10", "105.10")])
def test_conflicting_rows_are_all_rejected_in_any_order(order):
    kept, skipped = process(*({"close": close} for close in order))
    assert kept == []
    assert skipped == [(2, "conflict"), (3, "conflict"), (4, "conflict")]


def test_invalid_row_before_its_valid_twin():
    assert process({"volume": ""}, {}) == ([3], [(2, "invalid")])


def test_invalid_row_after_its_valid_twin():
    assert process({}, {"close": "-5"}) == ([2], [(3, "invalid")])


def test_other_dates_and_symbols_are_not_duplicates():
    assert process({}, {"date": "2026-12-16"}, {"symbol": "OTHER"}) == ([2, 3, 4], [])


def test_two_names_for_one_symbol_abort_the_import():
    valid, _ = parse_rows(csv_lines({}, {"date": "2026-12-16", "name": "Another Ltd"}))
    with pytest.raises(ImportAbortedError):
        collect_instruments(valid)
