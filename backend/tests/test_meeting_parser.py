from datetime import date

import pytest

from app.services.meeting_parser import parse_date_range, parse_days, parse_meeting, parse_time_range


# ---- parse_time_range ----------------------------------------------------------------------------

@pytest.mark.parametrize("text, expected", [
    ("9:30 am - 10:45 am", ("09:30", "10:45")),
    ("12:30 pm - 1:45 pm", ("12:30", "13:45")),
    ("7:00 pm - 9:50 pm", ("19:00", "21:50")),
    ("11:00 am - 12:15 pm", ("11:00", "12:15")),
    ("8:00 am - 11:50 am", ("08:00", "11:50")),
    # The one "anytime" online meeting in the SEMO data (BA490 Z74).
    ("12:00 am - 11:59 pm", ("00:00", "23:59")),
    ("12:00 pm - 1:00 pm", ("12:00", "13:00")),
    ("  9:30 AM-10:45 AM ", ("09:30", "10:45")),
])
def test_ac_5_8_time_range_formats(text, expected):
    assert parse_time_range(text) == expected


@pytest.mark.parametrize("text", ["TBA", "tba", "", "   ", None])
def test_time_range_tba_is_no_set_time(text):
    assert parse_time_range(text) == (None, None)


@pytest.mark.parametrize("text", [
    "9:30 - 10:45",          # no am/pm
    "9:30 am to 10:45 am",   # wrong separator
    "13:00 pm - 2:00 pm",    # hour out of range
    "9:75 am - 10:00 am",    # minute out of range
    "0:30 am - 1:00 am",     # hour 0 isn't valid on a 12-hour clock
    "noon",
])
def test_ac_5_9_time_range_malformed_raises(text):
    with pytest.raises(ValueError, match="time"):
        parse_time_range(text)


@pytest.mark.parametrize("text", ["10:45 am - 9:30 am", "1:00 pm - 1:00 pm", "11:59 pm - 12:00 am"])
def test_time_range_reversed_or_empty_raises(text):
    with pytest.raises(ValueError, match="ends before it starts"):
        parse_time_range(text)


def test_time_range_non_text_raises():
    with pytest.raises(ValueError):
        parse_time_range(930)


# ---- parse_days ----------------------------------------------------------------------------------

@pytest.mark.parametrize("text, expected", [
    ("", []),
    (None, []),
    ("M", [1]), ("T", [2]), ("W", [3]), ("R", [4]), ("F", [5]),
    ("MW", [1, 3]), ("TR", [2, 4]), ("MWF", [1, 3, 5]), ("MR", [1, 4]), ("MWRF", [1, 3, 4, 5]),
    ("MTWRFSU", [0, 1, 2, 3, 4, 5, 6]),
    ("fu", [0, 5]),
])
def test_days(text, expected):
    assert parse_days(text) == expected


@pytest.mark.parametrize("text", ["MX", "Th", "M W", "MM"])
def test_days_invalid_raises(text):
    with pytest.raises(ValueError):
        parse_days(text)


# ---- parse_date_range ----------------------------------------------------------------------------

@pytest.mark.parametrize("text, expected", [
    ("Jan 19, 2027 - May 14, 2027", (date(2027, 1, 19), date(2027, 5, 14))),
    ("Dec 21, 2026 - Jan 15, 2027", (date(2026, 12, 21), date(2027, 1, 15))),
    ("Mar 11, 2027 - Mar 11, 2027", (date(2027, 3, 11), date(2027, 3, 11))),
])
def test_date_range(text, expected):
    assert parse_date_range(text) == expected


@pytest.mark.parametrize("text", ["", "  ", None])
def test_date_range_blank(text):
    assert parse_date_range(text) == (None, None)


@pytest.mark.parametrize("text, message", [
    ("January 19, 2027 - May 14, 2027", "Unrecognised"),
    ("Jan 19 2027 - May 14 2027", "Unrecognised"),
    ("Foo 19, 2027 - May 14, 2027", "Unknown month"),
    ("Feb 30, 2027 - May 14, 2027", "Invalid date"),
    ("May 14, 2027 - Jan 19, 2027", "ends before it starts"),
])
def test_date_range_malformed_raises(text, message):
    with pytest.raises(ValueError, match=message):
        parse_date_range(text)


# ---- parse_meeting -------------------------------------------------------------------------------

LECTURE = {
    "meeting_order": 1,
    "time_range": "9:30 am - 10:45 am",
    "days": "R",
    "location": "Dempster Hall 026",
    "date_range": "Jan 19, 2027 - May 14, 2027",
    "meeting_type": "Lecture Only Course",
    "instructor": "Someone (P)",
}


def test_meeting_scheduled():
    parsed = parse_meeting(LECTURE)
    assert parsed["start_time"] == "09:30"
    assert parsed["end_time"] == "10:45"
    assert parsed["day_numbers"] == [4]
    assert parsed["start_date"] == "2027-01-19"
    assert parsed["end_date"] == "2027-05-14"
    # Original text kept for traceability.
    assert parsed["time_range"] == LECTURE["time_range"]
    assert parsed["instructor"] == LECTURE["instructor"]


def test_meeting_online_tba():
    parsed = parse_meeting({**LECTURE, "time_range": "TBA", "days": "", "location": "WEB"})
    assert (parsed["start_time"], parsed["end_time"], parsed["day_numbers"]) == (None, None, [])
    assert parsed["start_date"] == "2027-01-19"


def test_meeting_with_times_but_no_days_is_preserved_as_unscheduled():
    raw = {**LECTURE, "days": ""}
    parsed = parse_meeting(raw)

    assert (parsed["start_time"], parsed["end_time"], parsed["day_numbers"]) == ("09:30", "10:45", [])
    assert parsed["time_range"] == raw["time_range"]
    assert parsed["days"] == ""


def test_meeting_with_days_but_no_times_is_preserved_as_unscheduled():
    raw = {**LECTURE, "time_range": "TBA"}
    parsed = parse_meeting(raw)

    assert (parsed["start_time"], parsed["end_time"], parsed["day_numbers"]) == (None, None, [4])
    assert parsed["time_range"] == "TBA"
    assert parsed["days"] == "R"


def test_meeting_without_dates():
    parsed = parse_meeting({**LECTURE, "date_range": None})
    assert (parsed["start_date"], parsed["end_date"]) == (None, None)


@pytest.mark.parametrize("changes, message", [
    ({"time_range": "whenever"}, "Unrecognised time range"),
    ({"days": "MZ"}, "Unknown day letter"),
])
def test_meeting_malformed_values_raise(changes, message):
    with pytest.raises(ValueError, match=message):
        parse_meeting({**LECTURE, **changes})


def test_meeting_not_a_dict_raises():
    with pytest.raises(ValueError):
        parse_meeting(["9:30 am - 10:45 am"])
