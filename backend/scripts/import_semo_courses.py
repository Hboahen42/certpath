"""Import a validated SEMO Banner JSON export into the Supabase catalog.

Usage: python backend/scripts/import_semo_courses.py backend/data/semo_schedule_202720_ALL.json --term 202720 --dry-run
"""
import argparse
import json
import os
import re
import sys
from bisect import bisect_right
from collections import Counter
from pathlib import Path

from dotenv import load_dotenv

# The meeting parser lives in backend/app; make it importable when this script runs directly.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.services.meeting_parser import parse_meeting  # noqa: E402

CODE = re.compile(r"^[A-Z]{2}[0-9]{3}$")
CRN = re.compile(r"^[0-9]{5}$")
TERM = re.compile(r"^[0-9]{6}$")


def record_start_lines(source):
    """Return the physical source line where each top-level JSON array item starts."""
    line_starts = [0]
    line_starts.extend(index + 1 for index, char in enumerate(source) if char == "\n")
    decoder = json.JSONDecoder()

    position = 0
    while position < len(source) and source[position] in " \t\r\n":
        position += 1
    if position == len(source) or source[position] != "[":
        return []

    position += 1
    lines = []
    while position < len(source):
        while position < len(source) and source[position] in " \t\r\n":
            position += 1
        if position == len(source):
            break
        if source[position] == "]":
            return lines

        item_start = position
        _, position = decoder.raw_decode(source, position)
        lines.append(bisect_right(line_starts, item_start))

        while position < len(source) and source[position] in " \t\r\n":
            position += 1
        if position < len(source) and source[position] == ",":
            position += 1
        elif position < len(source) and source[position] == "]":
            return lines
        else:
            break

    raise ValueError("Could not locate source lines for the JSON records")


def validate_record(item, index, term, line_number, seen, incomplete_meetings=None):
    record = f"Line {line_number} (record {index})" if line_number else f"Record {index}"
    if not isinstance(item, dict):
        raise ValueError(f"{record}: expected an object")
    code = str(item.get("courseCode", "")).replace(" ", "").upper()
    crn = str(item.get("crn", ""))
    title = item.get("title")
    section = item.get("section")
    credits = item.get("creditHours")
    if not CODE.fullmatch(code):
        raise ValueError(f"{record}: invalid course code {code!r}")
    if not CRN.fullmatch(crn) or crn in seen:
        raise ValueError(f"{record}: invalid or duplicate CRN {crn!r}")
    seen.add(crn)
    if not isinstance(title, str) or not title.strip():
        raise ValueError(f"{record}: missing title")
    if not isinstance(section, str) or not section.strip():
        raise ValueError(f"{record}: missing section")
    if isinstance(credits, bool) or not isinstance(credits, (int, float)) or not (0 <= credits <= 999.9):
        raise ValueError(f"{record}: missing/invalid creditHours. Rerun the updated scraper.")
    schedule = item.get("schedule")
    if not isinstance(schedule, list):
        raise ValueError(f"{record}: schedule must be an array")
    meetings = []
    record_warnings = []
    for j, meeting in enumerate(schedule, start=1):
        if not isinstance(meeting, dict):
            raise ValueError(f"{record}, meeting {j}: expected an object")
        try:
            # Adds start_time/end_time/day_numbers/start_date/end_date; keeps the original text too.
            parsed = parse_meeting({
                "meeting_order": j,
                "time_range": meeting.get("timeRange"),
                "days": meeting.get("days"),
                "location": meeting.get("location"),
                "date_range": meeting.get("dateRange"),
                "meeting_type": meeting.get("type"),
                "instructor": meeting.get("instructor"),
            })
        except ValueError as exc:
            raise ValueError(f"{record}, meeting {j}: {exc}") from exc

        if parsed["start_time"] is not None and not parsed["day_numbers"]:
            issue = "time without days"
        elif parsed["day_numbers"] and parsed["start_time"] is None:
            issue = "days without time"
        else:
            issue = None
        if issue:
            record_warnings.append({
                "record": record,
                "course_code": f"{code[:2]} {code[2:]}",
                "section": section.strip(),
                "crn": crn,
                "meeting": j,
                "issue": issue,
                "time_range": parsed["time_range"],
                "days": parsed["days"],
            })
        meetings.append(parsed)

    record_data = {
        "course_code": code,
        "title": title.strip(),
        "department": code[:2],
        "term_code": term,
        "crn": crn,
        "section": section.strip(),
        "credit_hours": credits,
        "meetings": meetings,
    }
    if incomplete_meetings is not None:
        incomplete_meetings.extend(record_warnings)
    return record_data


def validate(raw, term, line_numbers=None, collect_errors=False, incomplete_meetings=None):
    if not TERM.fullmatch(term):
        raise ValueError("Term must be six digits, e.g. 202720")
    if not isinstance(raw, list) or not raw:
        raise ValueError("Input must be a nonempty JSON array")

    seen = set()
    output = []
    errors = []
    for index, item in enumerate(raw, start=1):
        line_number = line_numbers[index - 1] if line_numbers and index <= len(line_numbers) else None
        try:
            output.append(validate_record(item, index, term, line_number, seen, incomplete_meetings))
        except ValueError as exc:
            if not collect_errors:
                raise
            errors.append(str(exc))

    return (output, errors) if collect_errors else output


def report_incomplete_meetings(meetings):
    if not meetings:
        return

    counts = Counter(meeting["issue"] for meeting in meetings)
    for meeting in meetings:
        context = (
            f"{meeting['record']}, {meeting['course_code']} section {meeting['section']}, "
            f"CRN {meeting['crn']}, meeting {meeting['meeting']}"
        )
        print(
            f"Warning: {context}: {meeting['issue']}; "
            f"time_range={meeting['time_range']!r}, days={meeting['days']!r}",
            file=sys.stderr,
        )
    print(
        f"Warning: {len(meetings)} incomplete meetings "
        f"({counts['time without days']} with time but no days; "
        f"{counts['days without time']} with days but no time). "
        "They are retained as unscheduled and will not create calendar blocks.",
        file=sys.stderr,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("json_file", type=Path)
    parser.add_argument("--term", required=True, help="Banner term code, e.g. 202720")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    try:
        source = args.json_file.read_text(encoding="utf-8")
        raw = json.loads(source)
        line_numbers = record_start_lines(source) if isinstance(raw, list) else None
        incomplete_meetings = []
        records, errors = validate(
            raw,
            args.term,
            line_numbers,
            collect_errors=True,
            incomplete_meetings=incomplete_meetings,
        )
        report_incomplete_meetings(incomplete_meetings)
        if errors:
            for error in errors:
                print(f"Invalid: {error}", file=sys.stderr)
            if args.dry_run:
                summary = "Dry run found"
            else:
                summary = "Import aborted:"
            print(
                f"{summary} {len(errors)} invalid course records out of {len(raw)} "
                f"({len(records)} valid). No database changes.",
                file=sys.stderr,
            )
            sys.exit(1)
        if args.dry_run:
            print(
                f"Dry run found 0 invalid course records out of {len(raw)} "
                f"({len(records)} valid). No database changes."
            )
        counts = Counter(r["department"] for r in records)
        all_meetings = [m for r in records for m in r["meetings"]]
        no_time = sum(1 for m in all_meetings if m["start_time"] is None)
        print(f"Validated {len(records)} sections; departments: {dict(counts)}; meetings: {len(all_meetings)} "
              f"({no_time} with no set time)")
        if args.dry_run:
            print("Dry run complete. No database changes.")
            return
        # Load secrets from the repository root, independent of terminal working directory.
        repo_root = Path(__file__).resolve().parents[2]
        load_dotenv(repo_root / ".env")
        url = os.environ.get("SUPABASE_URL")
        key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
        if not url or not key:
            raise ValueError("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the project-root .env")
        from supabase import create_client
        client = create_client(url, key)
        result = client.rpc("import_semo_catalog", {"p_records": records}).execute()
        print("Import complete:", result.data)
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        print(f"Import aborted: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
