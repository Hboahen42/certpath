import sys
from types import SimpleNamespace

import pytest

import scripts.import_semo_courses as importer
from scripts.import_semo_courses import main, record_start_lines, validate

SOURCE = '''[
  {"courseCode": "CS101", "crn": "12345", "title": "Intro", "section": "01", "creditHours": 3, "schedule": []},
  {"courseCode": "invalid", "crn": "12346", "title": "Broken code", "section": "01", "creditHours": 3, "schedule": []},
  {"courseCode": "MA101", "crn": "12347", "title": "", "section": "01", "creditHours": 3, "schedule": []}
]'''

PARTIAL_SOURCE = '''[
  {"courseCode": "CS 101", "crn": "12345", "title": "Intro", "section": "01", "creditHours": 3,
   "schedule": [
     {"timeRange": "8:00 am - 3:00 pm", "days": "", "location": "TBA"},
     {"timeRange": "TBA", "days": "F", "location": "WEB"}
   ]}
]'''


def write_source(tmp_path):
    input_file = tmp_path / "courses.json"
    input_file.write_text(SOURCE, encoding="utf-8")
    return input_file


def write_partial_source(tmp_path):
    input_file = tmp_path / "partial-courses.json"
    input_file.write_text(PARTIAL_SOURCE, encoding="utf-8")
    return input_file


def test_dry_run_reports_all_invalid_courses_and_a_tally(tmp_path, monkeypatch, capsys):
    input_file = write_source(tmp_path)
    assert record_start_lines(SOURCE) == [2, 3, 4]
    monkeypatch.setattr(sys, "argv", ["import_semo_courses.py", str(input_file), "--term", "202730", "--dry-run"])

    with pytest.raises(SystemExit) as exit_info:
        main()

    assert exit_info.value.code == 1
    error_output = capsys.readouterr().err
    assert "Line 3 (record 2): invalid course code" in error_output
    assert "Line 4 (record 3): missing title" in error_output
    assert "2 invalid course records out of 3 (1 valid)" in error_output
    assert "No database changes." in error_output


def test_dry_run_reports_zero_invalid_courses(tmp_path, monkeypatch, capsys):
    input_file = tmp_path / "courses.json"
    input_file.write_text(
        '[{"courseCode": "CS101", "crn": "12345", "title": "Intro", "section": "01", '
        '"creditHours": 3, "schedule": []}]',
        encoding="utf-8",
    )
    monkeypatch.setattr(sys, "argv", ["import_semo_courses.py", str(input_file), "--term", "202730", "--dry-run"])

    main()

    assert "Dry run found 0 invalid course records out of 1 (1 valid)." in capsys.readouterr().out


def test_validation_keeps_partial_meeting_data_as_unscheduled():
    raw = [{
        "courseCode": "CS101",
        "crn": "12345",
        "title": "Intro",
        "section": "01",
        "creditHours": 3,
        "schedule": [
            {"timeRange": "8:00 am - 3:00 pm", "days": "", "location": "TBA"},
            {"timeRange": "TBA", "days": "F", "location": "WEB"},
        ],
    }]

    warnings = []
    meetings = validate(raw, "202730", incomplete_meetings=warnings)[0]["meetings"]

    assert meetings[0]["time_range"] == "8:00 am - 3:00 pm"
    assert (meetings[0]["start_time"], meetings[0]["end_time"], meetings[0]["day_numbers"]) == (
        "08:00", "15:00", []
    )
    assert meetings[1]["days"] == "F"
    assert (meetings[1]["start_time"], meetings[1]["end_time"], meetings[1]["day_numbers"]) == (
        None, None, [5]
    )
    assert [warning["issue"] for warning in warnings] == ["time without days", "days without time"]


def test_dry_run_reports_each_incomplete_meeting(tmp_path, monkeypatch, capsys):
    input_file = write_partial_source(tmp_path)
    monkeypatch.setattr(
        sys, "argv",
        ["import_semo_courses.py", str(input_file), "--term", "202730", "--dry-run"],
    )

    main()

    captured = capsys.readouterr()
    assert "Warning: Line 2 (record 1), CS 101 section 01, CRN 12345, meeting 1: time without days" in captured.err
    assert "time_range='8:00 am - 3:00 pm', days=''" in captured.err
    assert "Warning: Line 2 (record 1), CS 101 section 01, CRN 12345, meeting 2: days without time" in captured.err
    assert "time_range='TBA', days='F'" in captured.err
    assert "2 incomplete meetings (1 with time but no days; 1 with days but no time)" in captured.err
    assert "retained as unscheduled and will not create calendar blocks" in captured.err
    assert "Dry run found 0 invalid course records out of 1 (1 valid)." in captured.out


def test_normal_import_reports_incomplete_meetings_and_continues(
    tmp_path, monkeypatch, capsys
):
    input_file = write_partial_source(tmp_path)
    monkeypatch.setattr(sys, "argv", ["import_semo_courses.py", str(input_file), "--term", "202730"])
    monkeypatch.setattr(importer, "load_dotenv", lambda _path: None)
    monkeypatch.setenv("SUPABASE_URL", "https://example.test")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "fake-key")

    rpc_calls = []
    result = SimpleNamespace(data={"sections": 1})

    def fake_rpc(name, params):
        rpc_calls.append((name, params))
        return SimpleNamespace(execute=lambda: result)

    client = SimpleNamespace(rpc=fake_rpc)
    monkeypatch.setitem(sys.modules, "supabase", SimpleNamespace(create_client=lambda _url, _key: client))

    main()

    captured = capsys.readouterr()
    assert "Warning: Line 2 (record 1), CS 101 section 01, CRN 12345, meeting 1: time without days" in captured.err
    assert "Warning: Line 2 (record 1), CS 101 section 01, CRN 12345, meeting 2: days without time" in captured.err
    assert "Import complete: {'sections': 1}" in captured.out
    assert rpc_calls[0][0] == "import_semo_catalog"
    assert rpc_calls[0][1]["p_records"][0]["meetings"][0]["day_numbers"] == []
    assert rpc_calls[0][1]["p_records"][0]["meetings"][1]["day_numbers"] == [5]


def test_normal_import_reports_all_invalid_courses_before_database_access(
    tmp_path, monkeypatch, capsys
):
    input_file = write_source(tmp_path)
    monkeypatch.setenv("SUPABASE_URL", "")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "")
    monkeypatch.setattr(sys, "argv", ["import_semo_courses.py", str(input_file), "--term", "202730"])

    with pytest.raises(SystemExit) as exit_info:
        main()

    assert exit_info.value.code == 1
    error_output = capsys.readouterr().err
    assert "Line 3 (record 2): invalid course code" in error_output
    assert "Line 4 (record 3): missing title" in error_output
    assert "Import aborted: 2 invalid course records out of 3 (1 valid)." in error_output
    assert "No database changes." in error_output
    assert "Set SUPABASE_URL" not in error_output
