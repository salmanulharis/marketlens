"""Whole imports against a real PostgreSQL database."""

import json

import psycopg
import pytest
from helpers import SAMPLE_CSV, csv_lines

from marketlens_importer.__main__ import main


@pytest.fixture
def run(database_url, monkeypatch, capsys):
    monkeypatch.setenv("DATABASE_URL", database_url)

    def run_import(path):
        exit_code = main([str(path)])
        logs = [json.loads(line) for line in capsys.readouterr().out.splitlines()]
        return exit_code, logs

    return run_import


@pytest.fixture
def write_csv(tmp_path):
    def write(*rows):
        path = tmp_path / "prices.csv"
        path.write_text("".join(csv_lines(*rows)), encoding="utf-8", newline="")
        return path

    return write


def query(database_url, statement):
    with psycopg.connect(database_url) as connection:
        return connection.execute(statement).fetchall()


def market_data(database_url):
    # xmin changes whenever a row is rewritten, so equal results mean untouched rows.
    return (
        query(database_url, "SELECT xmin::text, * FROM instruments ORDER BY symbol"),
        query(database_url, "SELECT xmin::text, * FROM daily_prices ORDER BY symbol, trade_date"),
    )


def test_sample_file(run, database_url):
    exit_code, logs = run(SAMPLE_CSV)

    assert exit_code == 0
    skipped = [(row["line"], row["kind"], row["symbol"], row["date"]) for row in logs[:-1]]
    assert skipped == [
        (145, "invalid", "BHARATCHEM", "2026-12-11"),
        (153, "duplicate", "ALPHAENG", "2026-11-04"),
        (322, "invalid", "CORALBANK", "2026-13-01"),
        (395, "invalid", "EVERGREENFMCG", "2026-12-04"),
    ]
    assert logs[-1]["rows_read"] == 445
    assert logs[-1]["prices_inserted"] == 441
    assert query(
        database_url,
        "SELECT count(*), count(DISTINCT symbol), min(trade_date)::text, max(trade_date)::text"
        " FROM daily_prices",
    ) == [(441, 8, "2026-09-21", "2026-12-17")]
    # The valid twins of the two bad rows must have survived.
    assert query(
        database_url,
        "SELECT close::text, volume FROM daily_prices WHERE (symbol, trade_date) IN"
        " (('BHARATCHEM', '2026-12-11'), ('EVERGREENFMCG', '2026-12-04')) ORDER BY symbol",
    ) == [("684.39", 447803), ("1883.93", 70998)]


def test_repeated_import_changes_nothing(run, database_url):
    run(SAMPLE_CSV)
    before = market_data(database_url)

    exit_code, logs = run(SAMPLE_CSV)

    assert exit_code == 0
    assert (logs[-1]["prices_inserted"], logs[-1]["prices_unchanged"]) == (0, 441)
    assert market_data(database_url) == before


def test_watchlist_is_never_changed(run, database_url):
    run(SAMPLE_CSV)
    with psycopg.connect(database_url) as connection:
        connection.execute("INSERT INTO watchlist (symbol) VALUES ('FALCONIT')")
    before = query(database_url, "SELECT xmin::text, * FROM watchlist")

    run(SAMPLE_CSV)

    assert query(database_url, "SELECT xmin::text, * FROM watchlist") == before


def test_stored_values_win_over_a_different_file(run, write_csv, database_url):
    run(write_csv({}))

    exit_code, logs = run(
        write_csv({"close": "106.00", "sector": "Power"}, {"date": "2026-12-18", "sector": "Power"})
    )

    assert exit_code == 0
    assert [entry["event"] for entry in logs] == [
        "stored_instrument_kept",
        "stored_price_kept",
        "import_finished",
    ]
    assert logs[-1]["stored_values_kept"] == 2
    assert query(database_url, "SELECT sector FROM instruments") == [("IT",)]
    assert query(database_url, "SELECT close::text FROM daily_prices ORDER BY trade_date") == [
        ("105.10",),
        ("105.10",),
    ]


def test_failure_part_way_through_leaves_nothing_behind(run, write_csv, database_url):
    with psycopg.connect(database_url) as connection:
        connection.execute("ALTER TABLE daily_prices ADD CHECK (volume < 5000)")

    exit_code, logs = run(write_csv({}, {"date": "2026-12-16", "volume": "9000"}))

    assert exit_code == 1
    assert logs[-1]["event"] == "import_failed"
    assert market_data(database_url) == ([], [])


def test_unusable_files_fail(run, write_csv, tmp_path):
    assert run(tmp_path / "missing.csv")[0] == 1
    assert run(write_csv({"close": "-5"}))[0] == 1
