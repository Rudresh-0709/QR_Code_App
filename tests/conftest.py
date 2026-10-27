"""All database tests use a disposable database, never the user's project database."""
import os
from pathlib import Path
import tempfile

_TEST_DB_DIR = tempfile.TemporaryDirectory(prefix="qrstudio-tests-")
os.environ["DATABASE_URL"] = "sqlite:///" + (Path(_TEST_DB_DIR.name) / "test.db").as_posix()


def pytest_sessionfinish(session, exitstatus):
    from app.db.database import engine
    engine.dispose()
    _TEST_DB_DIR.cleanup()
