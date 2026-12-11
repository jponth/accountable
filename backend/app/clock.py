"""The only place the app reads the clock, so tests can pin the date."""

from datetime import date, datetime, time

_pinned_today: date | None = None


def today() -> date:
    return _pinned_today or date.today()


def now() -> datetime:
    if _pinned_today is not None:
        return datetime.combine(_pinned_today, time(12, 0))
    return datetime.now().replace(microsecond=0)


def pin(day: date | None) -> None:
    """Pin today() to a fixed date (tests only). Pass None to unpin."""
    global _pinned_today
    _pinned_today = day


def month_start(day: date, months_back: int = 0) -> date:
    """First day of the month `months_back` months before `day`'s month (negative goes forward)."""
    index = day.year * 12 + (day.month - 1) - months_back
    return date(index // 12, index % 12 + 1, 1)
