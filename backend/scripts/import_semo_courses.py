"""Import a validated SEMO Banner JSON export into the Supabase catalog.

Usage: python backend/scripts/import_semo_courses.py backend/data/semo_schedule_202720_CS.json --term 202720 --dry-run
"""
import argparse
import json
import os
import re
import sys
from collections import Counter
from pathlib import Path

from dotenv import load_dotenv

# The meeting parser lives in backend/app; make it importable when this script runs directly.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.services.meeting_parser import parse_meeting  # noqa: E402

CODE = re.compile(r"^[A-Z]{2}[0-9]{3}$")
CRN = re.compile(r"^[0-9]{5}$")
TERM = re.compile(r"^[0-9]{6}$")


def validate(raw, term):
    if not TERM.fullmatch(term):
        raise ValueError("Term must be six digits, e.g. 202720")
    if not isinstance(raw, list) or not raw:
        raise ValueError("Input must be a nonempty JSON array")
    seen = set()
    output = []
    for index, item in enumerate(raw, start=1):
        if not isinstance(item, dict):
            raise ValueError(f"Record {index}: expected an object")
        code = str(item.get("courseCode", "")).replace(" ", "").upper()
        crn = str(item.get("crn", ""))
        title = item.get("title")
        section = item.get("section")
        credits = item.get("creditHours")
        if not CODE.fullmatch(code):
            raise ValueError(f"Record {index}: invalid course code {code!r}")
        if not CRN.fullmatch(crn) or crn in seen:
            raise ValueError(f"Record {index}: invalid or duplicate CRN {crn!r}")
        seen.add(crn)
        if not isinstance(title, str) or not title.strip():
            raise ValueError(f"Record {index}: missing title")
        if not isinstance(section, str) or not section.strip():
            raise ValueError(f"Record {index}: missing section")
        if isinstance(credits, bool) or not isinstance(credits, (int, float)) or not (0 <= credits <= 999.9):
            raise ValueError(f"Record {index}: missing/invalid creditHours. Rerun the updated scraper.")
        schedule = item.get("schedule")
        if not isinstance(schedule, list):
            raise ValueError(f"Record {index}: schedule must be an array")
        meetings = []
        for j, meeting in enumerate(schedule, start=1):
            if not isinstance(meeting, dict):
                raise ValueError(f"Record {index}, meeting {j}: expected an object")
            try:
                # Adds start_time/end_time/day_numbers/start_date/end_date; keeps the original text too.
                meetings.append(parse_meeting({
                    "meeting_order": j,
                    "time_range": meeting.get("timeRange"),
                    "days": meeting.get("days"),
                    "location": meeting.get("location"),
                    "date_range": meeting.get("dateRange"),
                    "meeting_type": meeting.get("type"),
                    "instructor": meeting.get("instructor"),
                }))
            except ValueError as exc:
                raise ValueError(f"Record {index}, meeting {j}: {exc}") from exc
        output.append({
            "course_code": code,
            "title": title.strip(),
            "department": code[:2],
            "term_code": term,
            "crn": crn,
            "section": section.strip(),
            "credit_hours": credits,
            "meetings": meetings,
        })
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("json_file", type=Path)
    parser.add_argument("--term", required=True, help="Banner term code, e.g. 202720")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    try:
        raw = json.loads(args.json_file.read_text(encoding="utf-8"))
        records = validate(raw, args.term)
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
