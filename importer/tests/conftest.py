import os
import uuid

import psycopg
import pytest
from helpers import ROOT
from psycopg import sql
from psycopg.conninfo import make_conninfo

SERVER_URL = os.environ.get(
    "TEST_DATABASE_URL", "postgresql://marketlens:marketlens@127.0.0.1:5433/marketlens"
)


@pytest.fixture
def database_url():
    """A new, migrated database for one test, so development data is never touched."""
    name = f"test_importer_{uuid.uuid4().hex}"
    identifier = sql.Identifier(name)
    with psycopg.connect(SERVER_URL, autocommit=True, connect_timeout=5) as server:
        server.execute(sql.SQL("CREATE DATABASE {}").format(identifier))
        try:
            url = make_conninfo(SERVER_URL, dbname=name)
            with psycopg.connect(url) as connection:
                for migration in sorted((ROOT / "apps/api/migrations").glob("*.sql")):
                    up, _, _ = migration.read_text("utf-8").partition("-- Down Migration")
                    connection.execute(up)
            yield url
        finally:
            server.execute(sql.SQL("DROP DATABASE {} WITH (FORCE)").format(identifier))
