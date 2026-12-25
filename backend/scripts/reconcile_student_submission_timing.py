"""Reconcile only timing evidence for the legacy grade-item import.

Inputs: activity TSV (Activity_Key, Moodle_Module_ID, Moodle_Course_ID, Due_Date_Key)
and submission TSV (Submission_Key, User_Key, Moodle_User_ID, Course_Key,
Moodle_Course_ID, Activity_Key, Moodle_Module_ID, Attempt_Number, Submission_Status,
Submit_Date_Key, Due_Date_Key, activity Due_Date_Key, Is_Submitted_On_Time, optional flag).
Source CSV files are Moodle exports, without headers. Output is local SQL containing
only internal keys and timing fields. Do not commit the generated SQL.
"""
import argparse
import csv
import datetime
import sys
from pathlib import Path

csv.field_size_limit(sys.maxsize)
TZ = datetime.timezone(datetime.timedelta(hours=7))


def read_rows(path, delimiter=","):
    with path.open(encoding="utf-8-sig", newline="", errors="replace") as file:
        yield from csv.reader(file, delimiter=delimiter)


def num(value):
    try:
        return int(value)
    except (TypeError, ValueError):
        return 0


def date_key(timestamp):
    if not timestamp:
        return None
    date = datetime.datetime.fromtimestamp(timestamp, TZ).date()
    return int(date.strftime("%Y%m%d")) if 2020 <= date.year <= 2035 else None


def write_rows(file, table, columns, rows):
    fields = ",".join(columns)
    assignments = ",".join(f"{col}=VALUES({col})" for col in columns[1:])
    for start in range(0, len(rows), 500):
        values = ",\n".join(
            "(" + ",".join("NULL" if val is None else str(val) for val in row) + ")"
            for row in rows[start:start + 500]
        )
        file.write(f"INSERT INTO {table} ({fields}) VALUES\n{values}\nON DUPLICATE KEY UPDATE {assignments};\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("activities", "submissions", "source", "output"):
        parser.add_argument("--" + key, type=Path, required=True)
    args = parser.parse_args()
    activities = [tuple(map(num, row)) for row in read_rows(args.activities, "\t") if row]
    facts = [row for row in read_rows(args.submissions, "\t") if row and num(row[10]) == 0 and num(row[11]) == 20261130]
    grade_ids = {row[1] for row in activities}
    grade_items = {}
    for row in read_rows(args.source / "dlu_grade_items.csv"):
        if len(row) > 6 and num(row[0]) in grade_ids and row[5] == "assign":
            grade_items[num(row[0])] = (num(row[1]), num(row[6]))
    assignment_ids = {value[1] for value in grade_items.values()}
    assignments = {}
    # Moodle 3.9 mdl_assign: id, course, name, intro, introformat, ... duedate (index 10).
    for row in read_rows(args.source / "dlu_assign.csv"):
        if len(row) > 10 and num(row[0]) in assignment_ids:
            assignments[num(row[0])] = (num(row[1]), num(row[10]))
    activity_mapping = {}
    activity_rows = []
    for key, module, course, _ in activities:
        item = grade_items.get(module)
        assignment = assignments.get(item[1]) if item and item[0] == course else None
        if assignment and assignment[0] == course:
            activity_mapping[key] = (item[1], assignment[1])
        activity_rows.append((key, date_key(assignment[1]) if assignment and assignment[0] == course else None))
    wanted = {
        (activity_mapping[num(f[5])][0], num(f[2]), num(f[7]))
        for f in facts if num(f[5]) in activity_mapping
    }
    source_submissions = {}
    # Moodle 3.9 mdl_assign_submission: id, assignment, userid, timecreated,
    # timemodified, status, groupid, attemptnumber, latest.
    for row in read_rows(args.source / "dlu_assign_submission.csv"):
        if len(row) < 9:
            continue
        key = (num(row[1]), num(row[2]), num(row[7]))
        if key in wanted:
            candidate = (num(row[8]), num(row[4]), num(row[0]), row[5])
            if key not in source_submissions or candidate > source_submissions[key]:
                source_submissions[key] = candidate
    fact_rows = []
    verified = 0
    for fact in facts:
        mapping = activity_mapping.get(num(fact[5]))
        due_ts = mapping[1] if mapping else 0
        attempt = source_submissions.get((mapping[0], num(fact[2]), num(fact[7]))) if mapping else None
        submitted_ts = attempt[1] if attempt and attempt[3] == "submitted" else 0
        submitted = date_key(submitted_ts)
        due = date_key(due_ts)
        on_time = int(submitted_ts <= due_ts) if submitted and due else None
        if on_time is not None:
            verified += 1
        fact_rows.append((num(fact[0]), submitted, due, on_time))
    with args.output.open("w", encoding="utf-8", newline="\n") as file:
        file.write("USE lms_datawarehouse;\nSTART TRANSACTION;\n")
        write_rows(file, "Student_Activity_Timing", ["Activity_Key", "Due_Date_Key"], activity_rows)
        write_rows(file, "Student_Submission_Timing", ["Submission_Key", "Submit_Date_Key", "Due_Date_Key", "Is_Submitted_On_Time"], fact_rows)
        file.write("COMMIT;\n")
    print(f"Activities: {len(activity_rows)}; verified deadlines: {sum(row[1] is not None for row in activity_rows)}")
    print(f"Submission timing rows: {len(fact_rows)}; verified on-time flags: {verified}")


if __name__ == "__main__":
    main()
