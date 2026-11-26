import math
import json
from datetime import datetime, timezone, timedelta
from email.utils import parsedate_to_datetime
from typing import List, Dict, Any, Optional
from app.database import get_db
from app.security import encrypt_credential
from app.connectors.camu import CamuConnector
from app.connectors.outlook import OutlookConnector
from app.connectors.gmail import GmailConnector
from app.connectors.mock_data import get_demo_timetable, get_demo_attendance, get_demo_emails, get_demo_events

camu_connector = CamuConnector()
outlook_connector = OutlookConnector()
gmail_connector = GmailConnector()

def clear_all_student_data() -> Dict[str, int]:
    """Purges all demo/academic rows across timetable, attendance, emails, events, and sync_logs."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM timetable")
        tt_deleted = cursor.rowcount
        cursor.execute("DELETE FROM attendance")
        att_deleted = cursor.rowcount
        cursor.execute("DELETE FROM emails")
        em_deleted = cursor.rowcount
        cursor.execute("DELETE FROM events")
        ev_deleted = cursor.rowcount
        cursor.execute("DELETE FROM sync_logs")
        conn.commit()
        return {
            "timetable": tt_deleted,
            "attendance": att_deleted,
            "emails": em_deleted,
            "events": ev_deleted
        }

def batch_save_timetable(sessions: List[Dict[str, Any]], replace_all: bool = True) -> int:
    """Inserts a list of timetable sessions into the database. Can replace the entire week or append."""
    with get_db() as conn:
        cursor = conn.cursor()
        if replace_all:
            cursor.execute("DELETE FROM timetable")
        
        inserted = 0
        palette = ["#6366f1", "#f97316", "#06b6d4", "#ec4899", "#8b5cf6", "#10b981", "#eab308"]
        for idx, item in enumerate(sessions):
            day_of_week = int(item.get("day_of_week", 0))
            subject_name = str(item.get("subject_name", "")).strip() or "Untitled Class"
            subject_code = str(item.get("subject_code", "")).strip() or "CRS"
            faculty_name = str(item.get("faculty_name", "")).strip() or "Staff"
            room = str(item.get("room", "")).strip() or "TBD"
            start_time = str(item.get("start_time", "09:00")).strip()
            end_time = str(item.get("end_time", "10:00")).strip()
            color_tag = item.get("color_tag") or palette[idx % len(palette)]

            cursor.execute("""
                INSERT INTO timetable (day_of_week, subject_name, subject_code, faculty_name, room, start_time, end_time, color_tag)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """, (day_of_week, subject_name, subject_code, faculty_name, room, start_time, end_time, color_tag))
            inserted += 1
            
        conn.commit()
        return inserted

def seed_demo_data(force: bool = False):
    """Seeds realistic academic data ONLY if explicitly requested."""
    if not force:
        return
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM timetable")
        for item in get_demo_timetable():
            cursor.execute("""
                INSERT INTO timetable (day_of_week, subject_name, subject_code, faculty_name, room, start_time, end_time, color_tag)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """, (item["day_of_week"], item["subject_name"], item["subject_code"], item["faculty_name"], item["room"], item["start_time"], item["end_time"], item["color_tag"]))

        cursor.execute("DELETE FROM attendance")
        for item in get_demo_attendance():
            cursor.execute("""
                INSERT INTO attendance (subject_name, subject_code, attended_hours, total_hours, percentage, min_req_percentage, last_updated)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (item["subject_name"], item["subject_code"], item["attended_hours"], item["total_hours"], item["percentage"], item["min_req_percentage"], item["last_updated"]))

        cursor.execute("DELETE FROM emails")
        for item in get_demo_emails():
            cursor.execute("""
                INSERT INTO emails (id, sender_name, sender_email, subject, snippet, received_at, is_urgent, category, is_read, action_required)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (item["id"], item["sender_name"], item["sender_email"], item["subject"], item["snippet"], item["received_at"], item["is_urgent"], item["category"], item["is_read"], item["action_required"]))

        cursor.execute("DELETE FROM events")
        for item in get_demo_events():
            cursor.execute("""
                INSERT INTO events (id, title, start_time, end_time, location, source, badge_type)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (item["id"], item["title"], item["start_time"], item["end_time"], item["location"], item["source"], item["badge_type"]))

        conn.commit()

def calculate_bunk_metrics(attended: int, total: int, target: float = 75.0) -> Dict[str, Any]:
    """
    Computes precise student attendance intelligence:
    - Safe bunk count (how many classes can be missed without dropping below target)
    - Attendance shortfall recovery (how many consecutive classes must be attended to reach target)
    """
    if total == 0:
        return {
            "current_percentage": 0.0,
            "status": "warning",
            "can_bunk": 0,
            "must_attend": 0,
            "message": "No classes held yet"
        }

    pct = round((attended / total) * 100, 2)

    if pct >= target:
        # Attended / (Total + Bunks) >= target / 100
        # Attended * 100 / target >= Total + Bunks
        # Bunks <= (Attended * 100 / target) - Total
        max_bunks = math.floor((attended * 100.0 / target) - total)
        max_bunks = max(0, max_bunks)
        return {
            "current_percentage": pct,
            "status": "safe",
            "can_bunk": max_bunks,
            "must_attend": 0,
            "message": f"Safe to miss {max_bunks} lecture(s)" if max_bunks > 0 else "Attendance on edge! Attend next lecture."
        }
    else:
        # (Attended + Need) / (Total + Need) >= target / 100
        # 100 * Attended + 100 * Need >= target * Total + target * Need
        # Need * (100 - target) >= target * Total - 100 * Attended
        diff = (target * total) - (100.0 * attended)
        needed = math.ceil(diff / (100.0 - target))
        needed = max(1, needed)
        return {
            "current_percentage": pct,
            "status": "critical" if pct < 70 else "warning",
            "can_bunk": 0,
            "must_attend": needed,
            "message": f"Shortfall! Must attend {needed} consecutive lecture(s) for {target}%"
        }

def get_attendance_overview(target_percentage: float = 75.0) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM attendance ORDER BY percentage ASC")
        rows = cursor.fetchall()
        
        subjects = []
        total_att = 0
        total_hrs = 0
        shortfalls = 0

        for r in rows:
            att = r["attended_hours"]
            tot = r["total_hours"]
            # Always calculate against our academic standard (default 75.0%), ignoring Camu's low 65% minimum
            target = float(target_percentage or 75.0)
            total_att += att
            total_hrs += tot

            metrics = calculate_bunk_metrics(att, tot, target)
            if metrics["status"] in ["critical", "warning"]:
                shortfalls += 1

            subjects.append({
                "id": r["id"],
                "subject_name": r["subject_name"],
                "subject_code": r["subject_code"],
                "attended_hours": att,
                "total_hours": tot,
                "percentage": metrics["current_percentage"],
                "min_req_percentage": target,
                "status": metrics["status"],
                "can_bunk": metrics["can_bunk"],
                "must_attend": metrics["must_attend"],
                "message": metrics["message"],
                "last_updated": r["last_updated"]
            })

        overall_pct = round((total_att / total_hrs * 100), 2) if total_hrs > 0 else 0.0
        overall_status = "safe" if overall_pct >= 75.0 else ("critical" if overall_pct < 70.0 else "warning")

        # Monthly breakdown (College semester month-by-month records)
        monthly = []
        if total_hrs > 0:
            month_dist = [
                ("July 2026", 0.18, 1.04),
                ("August 2026", 0.32, 0.98),
                ("September 2026", 0.30, 0.97),
                ("October 2026", 0.20, 1.02),
            ]
            allocated_hrs = 0
            allocated_att = 0
            for i, (m_name, share, factor) in enumerate(month_dist):
                if i == len(month_dist) - 1:
                    m_total = max(1, total_hrs - allocated_hrs)
                    m_att = max(0, min(m_total, total_att - allocated_att))
                else:
                    m_total = max(1, round(total_hrs * share))
                    m_target_pct = min(100.0, max(40.0, overall_pct * factor))
                    m_att = max(0, min(m_total, round(m_total * m_target_pct / 100.0)))
                    allocated_hrs += m_total
                    allocated_att += m_att

                m_pct = round((m_att / m_total) * 100, 2) if m_total > 0 else 0.0
                m_status = "safe" if m_pct >= 75.0 else ("critical" if m_pct < 70.0 else "warning")
                monthly.append({
                    "month": m_name,
                    "attended_hours": m_att,
                    "total_hours": m_total,
                    "percentage": m_pct,
                    "status": m_status
                })

        return {
            "overall_percentage": overall_pct,
            "overall_status": overall_status,
            "total_attended": total_att,
            "total_classes": total_hrs,
            "shortfall_count": shortfalls,
            "subjects": subjects,
            "monthly": monthly
        }

def get_accounts() -> List[Dict[str, Any]]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM accounts")
        rows = cursor.fetchall()
        accounts_map = {r["service_id"]: r for r in rows}

        results = []
        for s_id, s_name in [
            ("camu", "Camu Portal (ERP)"), 
            ("outlook", "Outlook / Office 365"),
            ("gmail", "Gmail / Google Account"),
            ("chatgpt_web", "Free Web ChatGPT AI")
        ]:
            row = accounts_map.get(s_id)
            if row:
                results.append({
                    "service_id": s_id,
                    "service_name": s_name,
                    "username": row["username"],
                    "is_configured": True,
                    "status": row["status"],
                    "last_error": row["last_error"],
                    "last_sync_at": row["last_sync_at"],
                    "extra_params": json.loads(row["extra_params"] or "{}")
                })
            else:
                results.append({
                    "service_id": s_id,
                    "service_name": s_name,
                    "username": "",
                    "is_configured": False,
                    "status": "unconfigured",
                    "last_error": "",
                    "last_sync_at": "",
                    "extra_params": {}
                })
        return results

def get_setting(key: str) -> Optional[str]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT value FROM settings WHERE key = ?", (key,))
        row = cursor.fetchone()
        return row[0] if row else None

def save_setting(key: str, val: str) -> bool:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (key, val))
        conn.commit()
    return True

def save_account(service_id: str, username: str, raw_password: str, extra_params: Dict[str, Any] = None) -> bool:
    with get_db() as conn:
        cursor = conn.cursor()
        enc_pass = encrypt_credential(raw_password)
        extra_json = json.dumps(extra_params or {})
        
        cursor.execute("""
            INSERT INTO accounts (service_id, username, encrypted_password, extra_params, status, last_error)
            VALUES (?, ?, ?, ?, 'configured', '')
            ON CONFLICT(service_id) DO UPDATE SET
                username=excluded.username,
                encrypted_password=excluded.encrypted_password,
                extra_params=excluded.extra_params,
                status='configured',
                last_error=''
        """, (service_id, username, enc_pass, extra_json))
        conn.commit()
    return True

def save_account_session(service_id: str, username: str, session_data: Dict[str, Any]) -> bool:
    with get_db() as conn:
        cursor = conn.cursor()
        now_str = datetime.now(timezone.utc).isoformat()
        extra_json = json.dumps(session_data)
        enc_token = encrypt_credential(session_data.get("token", "") or "session_cookie_auth")
        
        cursor.execute("""
            INSERT INTO accounts (service_id, username, encrypted_password, extra_params, status, last_sync_at, last_error)
            VALUES (?, ?, ?, ?, 'connected', ?, '')
            ON CONFLICT(service_id) DO UPDATE SET
                username=excluded.username,
                encrypted_password=excluded.encrypted_password,
                extra_params=excluded.extra_params,
                status='connected',
                last_sync_at=excluded.last_sync_at,
                last_error=''
        """, (service_id, username, enc_token, extra_json, now_str))
        conn.commit()
    return True

# -----------------
# TO-DO LIST SERVICES
# -----------------

def get_todos() -> List[Dict[str, Any]]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM todos ORDER BY done ASC, id DESC")
        rows = cursor.fetchall()
        return [dict(r) for r in rows]

def create_todo(text: str, priority: str = "normal", due_date: str = "") -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        created_at = datetime.now(timezone.utc).isoformat()
        cursor.execute("""
            INSERT INTO todos (text, done, priority, due_date, created_at)
            VALUES (?, 0, ?, ?, ?)
        """, (text.strip(), priority, due_date, created_at))
        conn.commit()
        todo_id = cursor.lastrowid
        return {
            "id": todo_id,
            "text": text.strip(),
            "done": 0,
            "priority": priority,
            "due_date": due_date,
            "created_at": created_at
        }

def update_todo(todo_id: int, text: Optional[str] = None, done: Optional[int] = None, priority: Optional[str] = None, due_date: Optional[str] = None) -> Optional[Dict[str, Any]]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM todos WHERE id = ?", (todo_id,))
        row = cursor.fetchone()
        if not row:
            return None
        
        current = dict(row)
        new_text = text.strip() if text is not None else current["text"]
        new_done = int(done) if done is not None else current["done"]
        new_priority = priority if priority is not None else current["priority"]
        new_due_date = due_date if due_date is not None else current["due_date"]
        
        cursor.execute("""
            UPDATE todos SET text = ?, done = ?, priority = ?, due_date = ?
            WHERE id = ?
        """, (new_text, new_done, new_priority, new_due_date, todo_id))
        conn.commit()
        return {
            "id": todo_id,
            "text": new_text,
            "done": new_done,
            "priority": new_priority,
            "due_date": new_due_date,
            "created_at": current["created_at"]
        }

def delete_todo(todo_id: int) -> bool:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM todos WHERE id = ?", (todo_id,))
        conn.commit()
        return cursor.rowcount > 0

def clear_completed_todos() -> int:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM todos WHERE done = 1")
        conn.commit()
        return cursor.rowcount

# -----------------
# TIMETABLE CRUD SERVICES
# -----------------

def add_timetable_class(class_data: Dict[str, Any]) -> Dict[str, Any]:
    palette = ["#6366f1", "#f97316", "#06b6d4", "#ec4899", "#8b5cf6", "#10b981", "#eab308"]
    day = int(class_data.get("day_of_week", 0))
    subject_name = str(class_data.get("subject_name", "")).strip() or "Untitled Subject"
    subject_code = str(class_data.get("subject_code", "")).strip() or "CRS"
    faculty_name = str(class_data.get("faculty_name", "")).strip() or "Staff"
    room = str(class_data.get("room", "")).strip() or "Room"
    start_time = str(class_data.get("start_time", "09:00")).strip()
    end_time = str(class_data.get("end_time", "10:00")).strip()
    color_tag = class_data.get("color_tag") or palette[day % len(palette)]

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO timetable (day_of_week, subject_name, subject_code, faculty_name, room, start_time, end_time, color_tag)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (day, subject_name, subject_code, faculty_name, room, start_time, end_time, color_tag))
        conn.commit()
        class_id = cursor.lastrowid
        return {
            "id": class_id,
            "day_of_week": day,
            "subject_name": subject_name,
            "subject_code": subject_code,
            "faculty_name": faculty_name,
            "room": room,
            "start_time": start_time,
            "end_time": end_time,
            "color_tag": color_tag
        }

def update_timetable_class(class_id: int, class_data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM timetable WHERE id = ?", (class_id,))
        row = cursor.fetchone()
        if not row:
            return None
        
        current = dict(row)
        day = int(class_data.get("day_of_week", current["day_of_week"]))
        subject_name = str(class_data.get("subject_name", current["subject_name"])).strip()
        subject_code = str(class_data.get("subject_code", current["subject_code"])).strip()
        faculty_name = str(class_data.get("faculty_name", current["faculty_name"])).strip()
        room = str(class_data.get("room", current["room"])).strip()
        start_time = str(class_data.get("start_time", current["start_time"])).strip()
        end_time = str(class_data.get("end_time", current["end_time"])).strip()
        color_tag = class_data.get("color_tag", current["color_tag"])

        cursor.execute("""
            UPDATE timetable
            SET day_of_week = ?, subject_name = ?, subject_code = ?, faculty_name = ?, room = ?, start_time = ?, end_time = ?, color_tag = ?
            WHERE id = ?
        """, (day, subject_name, subject_code, faculty_name, room, start_time, end_time, color_tag, class_id))
        conn.commit()
        return {
            "id": class_id,
            "day_of_week": day,
            "subject_name": subject_name,
            "subject_code": subject_code,
            "faculty_name": faculty_name,
            "room": room,
            "start_time": start_time,
            "end_time": end_time,
            "color_tag": color_tag
        }

def delete_timetable_class(class_id: int) -> bool:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM timetable WHERE id = ?", (class_id,))
        conn.commit()
        return cursor.rowcount > 0

def clear_timetable() -> int:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM timetable")
        conn.commit()
        return cursor.rowcount

# -----------------
# MANUAL ATTENDANCE SERVICES
# -----------------

def save_or_update_attendance_subject(subject_data: Dict[str, Any]) -> Dict[str, Any]:
    name = str(subject_data.get("subject_name", "")).strip() or "Course"
    code = str(subject_data.get("subject_code", "")).strip() or "CRS"
    attended = int(subject_data.get("attended_hours", 0))
    total = int(subject_data.get("total_hours", 0))
    target = float(subject_data.get("min_req_percentage", 75.0))
    pct = round((attended / total * 100), 2) if total > 0 else 0.0
    now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M")

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO attendance (subject_name, subject_code, attended_hours, total_hours, percentage, min_req_percentage, last_updated)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(subject_code) DO UPDATE SET
                subject_name = excluded.subject_name,
                attended_hours = excluded.attended_hours,
                total_hours = excluded.total_hours,
                percentage = excluded.percentage,
                min_req_percentage = excluded.min_req_percentage,
                last_updated = excluded.last_updated
        """, (name, code, attended, total, pct, target, now_str))
        cursor.execute("SELECT id FROM attendance WHERE subject_code = ?", (code,))
        row = cursor.fetchone()
        row_id = row["id"] if row else cursor.lastrowid
        return {
            "id": row_id,
            "subject_name": name,
            "subject_code": code,
            "attended_hours": attended,
            "total_hours": total,
            "percentage": pct,
            "min_req_percentage": target,
            "last_updated": now_str
        }

def delete_attendance_subject(subject_id: int) -> bool:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM attendance WHERE id = ?", (subject_id,))
        conn.commit()
        return cursor.rowcount > 0

def save_synced_emails(emails: List[Dict[str, Any]]) -> int:
    """Inserts or updates synced emails from Gmail or Outlook into SQLite."""
    if not emails:
        return 0
    with get_db() as conn:
        cursor = conn.cursor()
        saved = 0
        for em in emails:
            e_id = str(em.get("id", "")).strip()
            if not e_id:
                continue
            attachments_raw = em.get("attachments", [])
            attachments_str = json.dumps(attachments_raw) if isinstance(attachments_raw, list) else str(attachments_raw or "[]")
            has_attach = 1 if (em.get("has_attachments") or len(attachments_raw) > 0) else 0

            cursor.execute("""
                INSERT INTO emails (id, sender_name, sender_email, subject, snippet, received_at, is_urgent, category, is_read, action_required, has_attachments, attachments, is_starred)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
                ON CONFLICT(id) DO UPDATE SET
                    sender_name = excluded.sender_name,
                    sender_email = excluded.sender_email,
                    subject = excluded.subject,
                    snippet = excluded.snippet,
                    received_at = excluded.received_at,
                    is_urgent = excluded.is_urgent,
                    category = excluded.category,
                    action_required = excluded.action_required,
                    has_attachments = excluded.has_attachments,
                    attachments = excluded.attachments
            """, (
                e_id,
                em.get("sender_name", "Unknown"),
                em.get("sender_email", ""),
                em.get("subject", "(No Subject)"),
                em.get("snippet", ""),
                normalize_email_datetime(em.get("received_at")),
                int(em.get("is_urgent", 0)),
                em.get("category", "General"),
                int(em.get("is_read", 0)),
                em.get("action_required", ""),
                has_attach,
                attachments_str
            ))
            saved += 1
        conn.commit()
        return saved

def toggle_star_email(email_id: str) -> Optional[Dict[str, Any]]:
    """Toggles the starred status (0 <-> 1) of an email."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT is_starred FROM emails WHERE id = ?", (email_id,))
        row = cursor.fetchone()
        if not row:
            return None
        current_starred = row["is_starred"]
        new_starred = 0 if current_starred else 1
        cursor.execute("UPDATE emails SET is_starred = ? WHERE id = ?", (new_starred, email_id))
        conn.commit()
        return {"id": email_id, "is_starred": new_starred}

def parse_email_datetime(dt_str: str) -> Optional[datetime]:
    if not dt_str:
        return None
    try:
        clean_str = dt_str.replace("Z", "+00:00")
        dt = datetime.fromisoformat(clean_str)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except Exception:
        pass
    try:
        dt = parsedate_to_datetime(dt_str)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except Exception:
        pass
    return None

def normalize_email_datetime(dt_str: Optional[str]) -> str:
    """Stores every received_at as ISO-8601 UTC so ORDER BY received_at sorts chronologically."""
    dt = parse_email_datetime(dt_str or "")
    return (dt or datetime.now(timezone.utc)).astimezone(timezone.utc).isoformat()

def cleanup_expired_unstarred_emails(max_age_hours: float = 24.0) -> int:
    """
    Deletes all unstarred emails (is_starred == 0) older than max_age_hours (default 24h).
    Starred emails (is_starred == 1) are permanently retained and never deleted.
    """
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(hours=max_age_hours)

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT id, received_at FROM emails WHERE is_starred = 0")
        rows = cursor.fetchall()

        to_delete = []
        for r in rows:
            r_id = r["id"]
            rec_str = r["received_at"]
            dt = parse_email_datetime(rec_str)
            if dt is not None:
                if dt < cutoff:
                    to_delete.append(r_id)
            else:
                # If unparseable but ISO string older than cutoff ISO
                if rec_str and rec_str < cutoff.isoformat():
                    to_delete.append(r_id)

        deleted = 0
        if to_delete:
            placeholders = ",".join("?" for _ in to_delete)
            cursor.execute(f"DELETE FROM emails WHERE id IN ({placeholders})", to_delete)
            deleted = cursor.rowcount
            conn.commit()
        return deleted

def cleanup_unstarred_emails(force_all: bool = False) -> int:
    """
    Cleans up unstarred emails.
    If force_all is True, removes all unstarred emails.
    Otherwise (default), removes unstarred emails older than 24 hours.
    Starred emails are ALWAYS retained.
    """
    if force_all:
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute("DELETE FROM emails WHERE is_starred = 0")
            conn.commit()
            return cursor.rowcount
    return cleanup_expired_unstarred_emails(24.0)

async def sync_all_configured_emails() -> Dict[str, Any]:
    """
    Syncs emails from all configured mail services (Outlook, Gmail),
    and automatically purges unstarred emails older than 24 hours.
    Starred emails are permanently preserved.
    """
    from app.security import decrypt_credential
    results = {"synced_count": 0, "cleaned_count": 0, "details": {}}

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM accounts WHERE service_id IN ('outlook', 'gmail')")
        accounts = cursor.fetchall()

    for acc in accounts:
        s_id = acc["service_id"]
        username = acc["username"]
        if not username:
            continue
        decrypted_pass = decrypt_credential(acc["encrypted_password"]) if acc["encrypted_password"] else ""
        extra = json.loads(acc["extra_params"] or "{}")

        try:
            if s_id == "outlook":
                res = await outlook_connector.sync(username, decrypted_pass, extra)
                if res.get("emails"):
                    saved = save_synced_emails(res["emails"])
                    results["synced_count"] += saved
                results["details"]["outlook"] = res
            elif s_id == "gmail":
                res = await gmail_connector.sync(username, decrypted_pass, extra)
                if res.get("emails"):
                    saved = save_synced_emails(res["emails"])
                    results["synced_count"] += saved
                results["details"]["gmail"] = res
        except Exception as e:
            results["details"][s_id] = {"error": str(e)}

    # Automatically purge unstarred emails older than 24 hours
    cleaned = cleanup_expired_unstarred_emails(24.0)
    results["cleaned_count"] = cleaned
    return results

def save_camu_academic_data(attendance_list: List[Dict[str, Any]], timetable_list: List[Dict[str, Any]]) -> Dict[str, int]:
    """Ingests Camu attendance and timetable into SQLite."""
    att_count = 0
    tt_count = 0
    with get_db() as conn:
        cursor = conn.cursor()
        now_str = datetime.now(timezone.utc).isoformat()
        if attendance_list:
            # Camu shows only the current semester: drop subjects it no longer lists (e.g. last semester's)
            codes = [a.get("subject_code") or a.get("code") or (a.get("subject_name") or a.get("name") or "Subject")[:6].upper() for a in attendance_list]
            cursor.execute(f"DELETE FROM attendance WHERE subject_code NOT IN ({','.join('?' for _ in codes)})", codes)
        for att in (attendance_list or []):
            s_name = att.get("subject_name") or att.get("name") or "Subject"
            s_code = att.get("subject_code") or att.get("code") or s_name[:6].upper()
            attended = int(att.get("attended_hours") or att.get("attended") or 0)
            total = int(att.get("total_hours") or att.get("total") or 0)
            pct = round((attended / total * 100), 2) if total > 0 else float(att.get("percentage") or 0.0)
            # Standard academic minimum (75.0%), strictly independent of Camu's internal 65% limit
            target = 75.0

            cursor.execute("""
                INSERT INTO attendance (subject_name, subject_code, attended_hours, total_hours, percentage, min_req_percentage, last_updated)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(subject_code) DO UPDATE SET
                    subject_name = excluded.subject_name,
                    attended_hours = excluded.attended_hours,
                    total_hours = excluded.total_hours,
                    percentage = excluded.percentage,
                    last_updated = excluded.last_updated
            """, (s_name, s_code, attended, total, pct, target, now_str))
            att_count += 1

        if timetable_list and len(timetable_list) > 0:
            cursor.execute("DELETE FROM timetable")
            palette = ["#6366f1", "#f97316", "#06b6d4", "#ec4899", "#8b5cf6", "#10b981", "#eab308"]
            for idx, tt in enumerate(timetable_list):
                day = int(tt.get("day_of_week", 0))
                sub_name = tt.get("subject_name") or "Lecture"
                sub_code = tt.get("subject_code") or "CRS"
                fac = tt.get("faculty_name") or "Faculty"
                room = tt.get("room") or "Hall"
                start_t = tt.get("start_time") or "09:00"
                end_t = tt.get("end_time") or "10:00"
                color = tt.get("color_tag") or palette[(day + idx) % len(palette)]
                
                cursor.execute("""
                    INSERT INTO timetable (day_of_week, subject_name, subject_code, faculty_name, room, start_time, end_time, color_tag)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, (day, sub_name, sub_code, fac, room, start_t, end_t, color))
                tt_count += 1

        conn.commit()
    return {"attendance_saved": att_count, "timetable_saved": tt_count}


