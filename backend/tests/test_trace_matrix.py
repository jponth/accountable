"""docs/REVIEW.md, Proof pass: a test that `npm run check` skips proves nothing there, so a
trace-matrix row naming one must also say how it's checked by hand."""

import re

from backend.app.db import REPO_ROOT

TESTS = REPO_ROOT / "backend" / "tests"
MATRIX = REPO_ROOT / "docs" / "trace_matrix.md"


def _skipped_by_default() -> set[str]:
    """Test files skipped as a whole unless something outside the checks is set up."""
    return {
        path.name
        for path in TESTS.glob("test_*.py")
        if re.search(r"^pytestmark = pytest\.mark\.skipif", path.read_text(), re.MULTILINE)
    }


def test_the_postgres_tests_are_found():
    assert {"test_postgres.py", "test_search_postgres.py"} <= _skipped_by_default()


def test_rows_proved_by_a_skipped_test_also_say_manual():
    skipped = _skipped_by_default()
    rows = [line for line in MATRIX.read_text().splitlines() if re.match(r"\| [A-Z]+-\d+ \|", line)]
    unproved = [
        row.split("|")[1].strip()
        for row in rows
        if any(f"`{name}`" in row for name in skipped) and "manual" not in row
    ]
    assert unproved == [], f"Named a test that npm run check skips, without 'manual': {unproved}"
