"""Parse SEMO Banner meeting text into structured values.

The scraper exports meetings as display text:
    timeRange  "9:30 am - 10:45 am" | "TBA"
    days       "" | "MWF" | "TR" | "MTWRFSU"   (U=Sun, M, T, W, R=Thu, F, S=Sat)
    dateRange  "Jan 19, 2027 - May 14, 2027"

These functions turn that into values the database can check and the app can lay out: 24-hour
"HH:MM" times, weekday numbers (Sunday = 0, as in JavaScript's Date.getDay), and ISO dates.
Malformed input raises ValueError naming the offending value; nothing is guessed.
"""
from __future__ import annotations

import re
from datetime import date
from typing import Any

TBA_VALUES = {"", "tba"}

# Banner day letters -> weekday number, Sunday = 0.
DAY_LETTERS = {"U": 0, "M": 1, "T": 2, "W": 3, "R": 4, "F": 5, "S": 6}

MONTHS = {
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
    "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
}

_TIME = r"(\d{1,2}):(\d{2})\s*([ap]m)"
_TIME_RANGE = re.compile(rf"^{_TIME}\s*-\s*{_TIME}$", re.IGNORECASE)
_DATE = r"([A-Za-z]{3})\s+(\d{1,2}),\s*(\d{4})"
_DATE_RANGE = re.compile(rf"^{_DATE}\s*-\s*{_DATE}$")


def _blank(value: Any) -> bool:
    return value is None or (isinstance(value, str) and value.strip().lower() in TBA_VALUES)


def _to_24h(hour_text: str, minute_text: str, meridiem: str, original: str) -> str:
    hour, minute = int(hour_text), int(minute_text)
    if not 1 <= hour <= 12 or not 0 <= minute <= 59:
        raise ValueError(f"Invalid time in {original!r}")
    meridiem = meridiem.lower()
    if meridiem == "am":
        hour = 0 if hour == 12 else hour
    else:
        hour = 12 if hour == 12 else hour + 12
    return f"{hour:02d}:{minute:02d}"


def parse_time_range(text: str | None) -> tuple[str | None, str | None]:
    """'9:30 am - 10:45 am' -> ('09:30', '10:45'). 'TBA', '' or None -> (None, None)."""
    if _blank(text):
        return None, None
    if not isinstance(text, str):
        raise ValueError(f"Time range must be text, got {text!r}")
    match = _TIME_RANGE.match(text.strip())
    if not match:
        raise ValueError(f"Unrecognised time range {text!r}")
    start = _to_24h(*match.group(1, 2, 3), text)
    end = _to_24h(*match.group(4, 5, 6), text)
    if end <= start:
        raise ValueError(f"Time range ends before it starts: {text!r}")
    return start, end


def parse_days(text: str | None) -> list[int]:
    """'MWF' -> [1, 3, 5]; 'MTWRFSU' -> [0, 1, 2, 3, 4, 5, 6]; '' or None -> []."""
    if text is None:
        return []
    if not isinstance(text, str):
        raise ValueError(f"Days must be text, got {text!r}")
    letters = text.strip().upper()
    numbers: list[int] = []
    for letter in letters:
        if letter not in DAY_LETTERS:
            raise ValueError(f"Unknown day letter {letter!r} in {text!r}")
        number = DAY_LETTERS[letter]
        if number in numbers:
            raise ValueError(f"Repeated day {letter!r} in {text!r}")
        numbers.append(number)
    return sorted(numbers)


def _to_date(month_text: str, day_text: str, year_text: str, original: str) -> date:
    month = MONTHS.get(month_text.lower())
    if month is None:
        raise ValueError(f"Unknown month {month_text!r} in {original!r}")
    try:
        return date(int(year_text), month, int(day_text))
    except ValueError as exc:
        raise ValueError(f"Invalid date in {original!r}") from exc


def parse_date_range(text: str | None) -> tuple[date | None, date | None]:
    """'Jan 19, 2027 - May 14, 2027' -> (date(2027, 1, 19), date(2027, 5, 14)). Blank -> (None, None)."""
    if text is None or (isinstance(text, str) and not text.strip()):
        return None, None
    if not isinstance(text, str):
        raise ValueError(f"Date range must be text, got {text!r}")
    match = _DATE_RANGE.match(text.strip())
    if not match:
        raise ValueError(f"Unrecognised date range {text!r}")
    start = _to_date(*match.group(1, 2, 3), text)
    end = _to_date(*match.group(4, 5, 6), text)
    if end < start:
        raise ValueError(f"Date range ends before it starts: {text!r}")
    return start, end


def parse_meeting(raw: dict[str, Any]) -> dict[str, Any]:
    """Adds start_time, end_time, day_numbers, start_date and end_date (ISO strings) to a meeting.

    `raw` uses the importer's keys (time_range, days, location, date_range, meeting_type, instructor,
    meeting_order); those are returned unchanged for traceability. Times and days must come together:
    a meeting is either scheduled (both) or has no set time (neither).
    """
    if not isinstance(raw, dict):
        raise ValueError(f"Meeting must be an object, got {raw!r}")
    start_time, end_time = parse_time_range(raw.get("time_range"))
    day_numbers = parse_days(raw.get("days"))
    if (start_time is None) != (not day_numbers):
        raise ValueError(
            f"Meeting has {'days but no times' if day_numbers else 'times but no days'}: "
            f"time_range={raw.get('time_range')!r}, days={raw.get('days')!r}"
        )
    start_date, end_date = parse_date_range(raw.get("date_range"))
    return {
        **raw,
        "start_time": start_time,
        "end_time": end_time,
        "day_numbers": day_numbers,
        "start_date": start_date.isoformat() if start_date else None,
        "end_date": end_date.isoformat() if end_date else None,
    }
