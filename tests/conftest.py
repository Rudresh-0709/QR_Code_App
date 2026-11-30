"""All database tests use a disposable database, never the user's project database."""
import os
from pathlib import Path
import tempfile

_TEST_DB_DIR = tempfile.TemporaryDirectory(prefix="qrstudio-tests-")
os.environ["DATABASE_URL"] = "sqlite:///" + (Path(_TEST_DB_DIR.name) / "test.db").as_posix()

# One session makes many auth and render calls; the limiter has its own unit
# test, so keep the per-minute budgets out of the way of behavioural tests.
os.environ.setdefault("QRSTUDIO_RATE_LIMIT_AUTH", "1000000")
os.environ.setdefault("QRSTUDIO_RATE_LIMIT_RENDER", "1000000")
# Billing is a separate integration; keep the tier endpoint open so plan
# contracts stay covered here.
os.environ.setdefault("QRSTUDIO_ALLOW_TIER_SELF_UPGRADE", "true")
# Registration uses the in-memory mailbox rather than a real relay.
os.environ.setdefault("TESTING", "1")


def pytest_sessionfinish(session, exitstatus):
    from app.db.database import engine
    engine.dispose()
    _TEST_DB_DIR.cleanup()
