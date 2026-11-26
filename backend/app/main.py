from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Dict, Any, Optional, List
from datetime import datetime, timezone
import json

import asyncio
from app.database import get_db, init_db
from app.security import decrypt_credential
from app.connectors.camu import CamuConnector
from app.connectors.outlook import OutlookConnector
from app.connectors.gmail import GmailConnector
from app.connectors.chatgpt_web import chatgpt_web_connector
from app.connectors.news import fetch_india_news
from app.connectors.ai_advisor import generate_ai_briefing
from app.services import (
    seed_demo_data,
    clear_all_student_data,
    batch_save_timetable,
    get_attendance_overview,
    get_accounts,
    save_account,
    get_setting,
    save_setting,
    get_todos,
    create_todo,
    update_todo,
    delete_todo,
    clear_completed_todos,
    add_timetable_class,
    update_timetable_class,
    delete_timetable_class,
    clear_timetable,
    save_or_update_attendance_subject,
    delete_attendance_subject,
    save_account_session,
    save_synced_emails,
    toggle_star_email,
    cleanup_unstarred_emails,
    cleanup_expired_unstarred_emails,
    sync_all_configured_emails,
    parse_email_datetime,
    save_camu_academic_data
)

app = FastAPI(title="Unified Academic Hub API", version="1.2.0")

# Enable CORS for frontend Vite dev server & production
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

camu_connector = CamuConnector()
outlook_connector = OutlookConnector()
gmail_connector = GmailConnector()

async def background_email_sync_loop():
    """Checks emails immediately on app start and then every 30 minutes while the app is open."""
    await asyncio.sleep(2)
    while True:
        try:
            print("[Email Auto-Sync] Checking for incoming mail & running 24h retention cleanup...")
            await sync_all_configured_emails()
        except Exception as e:
            print(f"[Email Auto-Sync] Sync check error: {e}")
        # Check every 30 minutes (1800 seconds)
        await asyncio.sleep(1800)

@app.on_event("startup")
async def on_startup():
    init_db()
    # Launch background mail sync loop: immediate check + every 30 mins
    asyncio.create_task(background_email_sync_loop())
    # Demo data is NOT seeded automatically on startup to maintain authentic student records.

@app.get("/api/health")
def health_check():
    return {"status": "ok", "app": "Unified Academic Hub"}

class CredentialPayload(BaseModel):
    username: str
    password: str
    extra_params: Optional[Dict[str, Any]] = None

class TestCredPayload(BaseModel):
    username: str
    password: str
    extra_params: Optional[Dict[str, Any]] = None

class AIKeyPayload(BaseModel):
    api_key: str
    provider: Optional[str] = "openai"  # "openai" or "gemini"

@app.get("/api/health")
def health_check():
    return {"status": "ok", "timestamp": datetime.now(timezone.utc).isoformat()}

@app.get("/api/accounts")
def list_accounts():
    """Returns configured services status without exposing passwords."""
    return get_accounts()

class SessionPayload(BaseModel):
    username: Optional[str] = ""
    token: Optional[str] = ""
    cookies: Optional[List[Dict[str, Any]]] = None
    extra_params: Optional[Dict[str, Any]] = None

@app.post("/api/accounts/{service_id}")
def update_account(service_id: str, payload: CredentialPayload):
    if service_id not in ["camu", "outlook", "gmail"]:
        raise HTTPException(status_code=400, detail="Unsupported service ID")
    save_account(service_id, payload.username, payload.password, payload.extra_params)
    return {"message": f"{service_id.capitalize()} credentials securely saved locally.", "status": "configured"}

@app.post("/api/accounts/{service_id}/session")
def update_account_session(service_id: str, payload: SessionPayload):
    """
    Saves authenticated browser session cookies/tokens from the internal desktop browser.
    Eliminates the need for basic IMAP passwords or App Passwords.
    """
    if service_id not in ["camu", "outlook", "gmail", "chatgpt_web"]:
        raise HTTPException(status_code=400, detail="Unsupported service ID")

    session_data = {
        "auth_type": "session",
        "token": payload.token,
        "cookies": payload.cookies or [],
        "extra_params": payload.extra_params or {}
    }

    if service_id == "chatgpt_web" and payload.token:
        save_setting("chatgpt_web_session_token", payload.token)

    # If emails were extracted from the authenticated session window, save them immediately
    if payload.extra_params and "emails" in payload.extra_params:
        save_synced_emails(payload.extra_params["emails"])

    # If Camu academic records were extracted from the authenticated session window, save them
    if service_id == "camu" and payload.extra_params:
        att = payload.extra_params.get("attendance", [])
        tt = payload.extra_params.get("timetable", [])
        if att or tt:
            save_camu_academic_data(att, tt)

    username = payload.username or f"{service_id.capitalize()} User"
    save_account_session(service_id, username, session_data)
    return {
        "success": True,
        "message": f"{service_id.capitalize()} connected via internal desktop browser session.",
        "status": "connected",
        "username": username
    }

@app.post("/api/accounts/{service_id}/test")
async def test_credentials(service_id: str, payload: TestCredPayload):
    """Tests live authentication with the provided credentials."""
    extra = payload.extra_params or {}
    if service_id == "camu":
        success, msg = await camu_connector.test_connection(payload.username, payload.password, extra)
    elif service_id == "outlook":
        success, msg = await outlook_connector.test_connection(payload.username, payload.password, extra)
    elif service_id == "gmail":
        success, msg = await gmail_connector.test_connection(payload.username, payload.password, extra)
    else:
        raise HTTPException(status_code=400, detail="Invalid service")
    
    return {"success": success, "message": msg}

@app.get("/api/settings/ai-key")
def get_ai_key_status(provider: str = "openai"):
    key_name = "openai_api_key" if provider == "openai" else "gemini_api_key"
    key = get_setting(key_name)
    return {
        "provider": provider,
        "is_configured": bool(key),
        "masked_key": (key[:4] + "••••••••" + key[-4:]) if key and len(key) > 8 else ("••••" if key else "")
    }

@app.get("/api/settings/ai-keys")
def get_all_ai_keys_status():
    openai_k = get_setting("openai_api_key")
    gemini_k = get_setting("gemini_api_key")
    return {
        "openai": {
            "is_configured": bool(openai_k),
            "masked_key": (openai_k[:4] + "••••••••" + openai_k[-4:]) if openai_k and len(openai_k) > 8 else ""
        },
        "gemini": {
            "is_configured": bool(gemini_k),
            "masked_key": (gemini_k[:4] + "••••••••" + gemini_k[-4:]) if gemini_k and len(gemini_k) > 8 else ""
        }
    }

@app.post("/api/settings/ai-key")
def set_ai_key(payload: AIKeyPayload):
    provider = payload.provider.lower() if payload.provider else "openai"
    key_name = "openai_api_key" if provider == "openai" else "gemini_api_key"
    save_setting(key_name, payload.api_key.strip())
    return {
        "message": f"{'ChatGPT / OpenAI' if provider == 'openai' else 'Gemini'} API Key saved securely.",
        "provider": provider,
        "is_configured": bool(payload.api_key.strip())
    }

@app.get("/api/news")
async def get_india_news():
    """Returns daily important news of what happened in India."""
    return await fetch_india_news()

class AskAIPayload(BaseModel):
    prompt: str

@app.post("/api/ai/ask")
async def ask_chatgpt(payload: AskAIPayload):
    now = datetime.now()
    current_day = now.weekday()
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM timetable WHERE day_of_week = ? ORDER BY start_time ASC", (current_day,))
        today_classes = [dict(r) for r in cursor.fetchall()]
        cursor.execute("SELECT * FROM emails WHERE is_urgent = 1 ORDER BY received_at DESC LIMIT 4")
        urgent_emails = [dict(r) for r in cursor.fetchall()]
        cursor.execute("SELECT * FROM events ORDER BY start_time ASC LIMIT 5")
        events = [dict(r) for r in cursor.fetchall()]

    current_time_str = now.strftime("%H:%M")
    ongoing_class = None
    next_class = None
    for cls in today_classes:
        if cls["start_time"] <= current_time_str <= cls["end_time"]:
            ongoing_class = cls
            break
        elif cls["start_time"] > current_time_str and not next_class:
            next_class = cls

    attendance_data = get_attendance_overview()
    try:
        india_news = await fetch_india_news()
    except Exception:
        india_news = []

    academic_context = {
        "today_classes": today_classes,
        "ongoing_class": ongoing_class,
        "next_class": next_class,
        "urgent_emails": urgent_emails,
        "attendance_summary": attendance_data,
        "upcoming_events": events,
        "india_news": india_news,
    }

    response_text = await chatgpt_web_connector.ask(payload.prompt, academic_context)
    return {"response": response_text, "engine": "Free Web ChatGPT"}

@app.get("/api/ai/briefing")
async def get_ai_daily_briefing():
    """Generates an intelligent daily briefing using free Web ChatGPT."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT username FROM accounts WHERE service_id = 'gmail'")
        row = cursor.fetchone()
        gmail_email = row[0] if row else None

        now = datetime.now()
        current_day = now.weekday()
        cursor.execute("SELECT * FROM timetable WHERE day_of_week = ? ORDER BY start_time ASC", (current_day,))
        today_classes = [dict(r) for r in cursor.fetchall()]

        cursor.execute("SELECT * FROM emails WHERE is_urgent = 1 ORDER BY received_at DESC LIMIT 3")
        urgent_emails = [dict(r) for r in cursor.fetchall()]

    attendance_data = get_attendance_overview()
    india_news = await fetch_india_news()

    return await generate_ai_briefing(gmail_email, today_classes, urgent_emails, attendance_data, india_news)

@app.post("/api/sync")
async def trigger_sync(service_id: Optional[str] = None):
    """Triggers sync from Camu, Outlook, and/or Gmail using stored credentials."""
    with get_db() as conn:
        cursor = conn.cursor()
        query = "SELECT * FROM accounts"
        params = []
        if service_id:
            query += " WHERE service_id = ?"
            params.append(service_id)
        cursor.execute(query, params)
        accounts = cursor.fetchall()

    results = {}
    for acc in accounts:
        s_id = acc["service_id"]
        username = acc["username"]
        decrypted_pass = decrypt_credential(acc["encrypted_password"])
        extra = json.loads(acc["extra_params"] or "{}")
        
        if s_id == "camu":
            res = await camu_connector.sync(username, decrypted_pass, extra)
            results["camu"] = res
            if res.get("timetable"):
                batch_save_timetable(res["timetable"], replace_all=True)
        elif s_id == "outlook":
            res = await outlook_connector.sync(username, decrypted_pass, extra)
            results["outlook"] = res
            if res.get("emails"):
                save_synced_emails(res["emails"])
        elif s_id == "gmail":
            res = await gmail_connector.sync(username, decrypted_pass, extra)
            results["gmail"] = res
            if res.get("emails"):
                save_synced_emails(res["emails"])

        # Update last sync timestamp
        with get_db() as conn:
            c = conn.cursor()
            c.execute("UPDATE accounts SET last_sync_at = ? WHERE service_id = ?", (datetime.now(timezone.utc).isoformat(), s_id))
            conn.commit()

    return {"message": "Sync completed", "details": results}

@app.post("/api/data/clear")
def clear_demo_and_student_data():
    """Purges all demo & active academic data across timetable, attendance, emails, events."""
    counts = clear_all_student_data()
    return {"message": "All demo academic data cleared successfully.", "cleared": counts}

@app.post("/api/demo/seed")
def seed_demo_endpoint():
    """Seeds sample starter data for demo/testing."""
    seed_demo_data()
    return {"message": "Sample academic demo data loaded successfully."}

class OnboardingPayload(BaseModel):
    gmail_email: str
    gmail_password: Optional[str] = ""
    camu_username: Optional[str] = ""
    camu_password: Optional[str] = ""
    camu_portal_url: Optional[str] = "https://www.mycamu.co.in/#/login"
    outlook_email: Optional[str] = ""
    outlook_password: Optional[str] = ""
    outlook_imap_host: Optional[str] = "outlook.office365.com"

@app.post("/api/auth/onboarding")
async def complete_onboarding(payload: OnboardingPayload):
    """
    Onboarding flow:
    1. Authenticates Gmail to activate free Web ChatGPT AI session first.
    2. Securely saves Camu ERP & Outlook credentials.
    3. Attempts live Camu sync to automatically pull timetable & attendance.
    """
    results = {}
    
    # Step 1: Connect Gmail / Google account for ChatGPT Web
    if payload.gmail_email:
        save_account("gmail", payload.gmail_email, payload.gmail_password or "")
        chatgpt_auth = await chatgpt_web_connector.authenticate_with_google(payload.gmail_email, payload.gmail_password or "")
        results["chatgpt_web"] = chatgpt_auth

    # Step 2: Camu ERP Connection
    timetable_fetched = False
    if payload.camu_username and payload.camu_password:
        camu_extra = {"portal_url": payload.camu_portal_url or "https://www.mycamu.co.in/#/login"}
        save_account("camu", payload.camu_username, payload.camu_password, camu_extra)
        
        # Test & sync Camu data
        camu_res = await camu_connector.sync(payload.camu_username, payload.camu_password, camu_extra)
        results["camu"] = camu_res
        if camu_res.get("timetable") and len(camu_res["timetable"]) > 0:
            batch_save_timetable(camu_res["timetable"], replace_all=True)
            timetable_fetched = True

    # Step 3: Outlook / College 365 Connection
    if payload.outlook_email and payload.outlook_password:
        outlook_extra = {"imap_host": payload.outlook_imap_host or "outlook.office365.com"}
        save_account("outlook", payload.outlook_email, payload.outlook_password, outlook_extra)
        outlook_res = await outlook_connector.sync(payload.outlook_email, payload.outlook_password, outlook_extra)
        results["outlook"] = outlook_res

    return {
        "success": True,
        "message": "Student setup completed successfully!",
        "timetable_fetched": timetable_fetched,
        "results": results
    }

class TodoCreatePayload(BaseModel):
    text: str
    priority: Optional[str] = "normal"
    due_date: Optional[str] = ""

class TodoUpdatePayload(BaseModel):
    text: Optional[str] = None
    done: Optional[int] = None
    priority: Optional[str] = None
    due_date: Optional[str] = None

class SingleClassPayload(BaseModel):
    day_of_week: int
    subject_name: str
    subject_code: str
    faculty_name: Optional[str] = "Staff"
    room: Optional[str] = "Room"
    start_time: str = "09:00"
    end_time: str = "10:00"
    color_tag: Optional[str] = None

class AttendanceSubjectPayload(BaseModel):
    subject_name: str
    subject_code: str
    attended_hours: int
    total_hours: int
    min_req_percentage: Optional[float] = 75.0

# -----------------
# TO-DO LIST API
# -----------------

@app.get("/api/todos")
def list_todos():
    return get_todos()

@app.post("/api/todos")
def add_todo(payload: TodoCreatePayload):
    if not payload.text.strip():
        raise HTTPException(status_code=400, detail="Task text cannot be empty")
    return create_todo(payload.text, payload.priority or "normal", payload.due_date or "")

@app.put("/api/todos/{todo_id}")
def edit_todo(todo_id: int, payload: TodoUpdatePayload):
    res = update_todo(todo_id, payload.text, payload.done, payload.priority, payload.due_date)
    if not res:
        raise HTTPException(status_code=404, detail="Task not found")
    return res

@app.delete("/api/todos/{todo_id}")
def remove_todo(todo_id: int):
    success = delete_todo(todo_id)
    if not success:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"success": True, "message": "Task removed"}

@app.post("/api/todos/clear-completed")
def remove_completed_todos():
    count = clear_completed_todos()
    return {"success": True, "cleared_count": count}

# -----------------
# TIMETABLE API & IMAGE SCANNER
# -----------------

@app.post("/api/timetable/upload-image")
async def upload_timetable_image(
    file: UploadFile = File(...),
    apply_immediately: bool = Form(False),
    api_key: Optional[str] = Form(None)
):
    """
    Accepts an uploaded weekly timetable photo/screenshot.
    Uses ChatGPT Vision (or Gemini Vision) to extract class slots, days, timings, and rooms.
    """
    contents = await file.read()
    mime_type = file.content_type or "image/png"
    
    ai_result = await chatgpt_web_connector.parse_timetable_image(contents, mime_type, api_key=api_key)
    
    if not ai_result.get("success", False):
        return {
            "success": False,
            "needs_key": ai_result.get("needs_key", False),
            "message": ai_result.get("message", "Failed to parse timetable image."),
            "sessions": []
        }

    sessions = ai_result.get("sessions", [])
    if apply_immediately and sessions:
        saved_count = batch_save_timetable(sessions, replace_all=True)
        return {
            "success": True,
            "message": f"Successfully parsed and applied {saved_count} weekly classes using {ai_result.get('engine', 'ChatGPT Vision')}!",
            "engine": ai_result.get("engine", "ChatGPT Vision"),
            "sessions": sessions
        }
    
    return {
        "success": True,
        "message": ai_result.get("message", "Timetable parsed successfully!"),
        "engine": ai_result.get("engine", "ChatGPT Vision"),
        "sessions": sessions
    }

class BatchTimetablePayload(BaseModel):
    sessions: List[Dict[str, Any]]
    replace_all: bool = True

@app.post("/api/timetable/batch")
def save_batch_timetable(payload: BatchTimetablePayload):
    """Manually batch-updates or appends timetable sessions."""
    saved_count = batch_save_timetable(payload.sessions, replace_all=payload.replace_all)
    return {"success": True, "saved_count": saved_count, "message": f"{saved_count} classes updated in timetable."}

@app.post("/api/timetable")
def add_class(payload: SingleClassPayload):
    new_class = add_timetable_class(payload.dict())
    return {"success": True, "class": new_class}

@app.put("/api/timetable/{class_id}")
def update_class(class_id: int, payload: SingleClassPayload):
    updated = update_timetable_class(class_id, payload.dict())
    if not updated:
        raise HTTPException(status_code=404, detail="Class session not found")
    return {"success": True, "class": updated}

@app.delete("/api/timetable/{class_id}")
def remove_class(class_id: int):
    success = delete_timetable_class(class_id)
    if not success:
        raise HTTPException(status_code=404, detail="Class session not found")
    return {"success": True, "message": "Class removed"}

@app.delete("/api/timetable")
def clear_all_classes():
    count = clear_timetable()
    return {"success": True, "message": f"Cleared {count} classes from timetable."}

# -----------------
# MANUAL ATTENDANCE API
# -----------------

@app.post("/api/attendance")
def add_or_update_subject_attendance(payload: AttendanceSubjectPayload):
    res = save_or_update_attendance_subject(payload.dict())
    return {"success": True, "subject": res}

@app.delete("/api/attendance/{subject_id}")
def remove_subject_attendance(subject_id: int):
    success = delete_attendance_subject(subject_id)
    if not success:
        raise HTTPException(status_code=404, detail="Subject not found")
    return {"success": True, "message": "Subject attendance removed"}

@app.get("/api/timetable")
def get_timetable(day: Optional[int] = None):
    """Returns timetable classes. If day is specified (0=Mon, 6=Sun), filters for that day."""
    with get_db() as conn:
        cursor = conn.cursor()
        if day is not None:
            cursor.execute("SELECT * FROM timetable WHERE day_of_week = ? ORDER BY start_time ASC", (day,))
        else:
            cursor.execute("SELECT * FROM timetable ORDER BY day_of_week ASC, start_time ASC")
        rows = cursor.fetchall()
        return [dict(r) for r in rows]

@app.get("/api/attendance")
def get_attendance(target: Optional[float] = 75.0):
    """Returns subject-wise attendance and safe-bunk / shortfall metrics."""
    return get_attendance_overview(target_percentage=target or 75.0)

@app.get("/api/emails")
def get_emails(urgent_only: bool = False):
    # Prune unstarred emails older than 24 hours automatically on every fetch
    cleanup_expired_unstarred_emails(24.0)
    with get_db() as conn:
        cursor = conn.cursor()
        if urgent_only:
            cursor.execute("SELECT * FROM emails WHERE is_urgent = 1 ORDER BY received_at DESC")
        else:
            cursor.execute("SELECT * FROM emails ORDER BY received_at DESC")
        rows = cursor.fetchall()
        result = []
        for r in rows:
            d = dict(r)
            raw_att = d.get("attachments") or "[]"
            if isinstance(raw_att, str):
                try:
                    d["attachments"] = json.loads(raw_att)
                except Exception:
                    d["attachments"] = []
            result.append(d)
        # Sort on parsed dates too, so rows saved before normalization (RFC-2822 strings) still land in order
        epoch = datetime.min.replace(tzinfo=timezone.utc)
        result.sort(key=lambda e: parse_email_datetime(e.get("received_at") or "") or epoch, reverse=True)
        return result

@app.post("/api/emails/sync")
async def sync_emails_endpoint():
    """Syncs emails from all configured mail accounts (Outlook & Gmail) and cleans up expired unstarred emails."""
    res = await sync_all_configured_emails()
    return {
        "success": True,
        "message": f"Synced {res.get('synced_count', 0)} new emails. Automatically purged {res.get('cleaned_count', 0)} unstarred emails older than 24h.",
        **res
    }

@app.post("/api/emails/{email_id}/toggle-read")
def toggle_email_read(email_id: str):
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("UPDATE emails SET is_read = CASE WHEN is_read = 1 THEN 0 ELSE 1 END WHERE id = ?", (email_id,))
        conn.commit()
    return {"success": True}

@app.post("/api/emails/{email_id}/star")
def toggle_email_star_endpoint(email_id: str):
    res = toggle_star_email(email_id)
    if not res:
        raise HTTPException(status_code=404, detail="Email not found")
    return {"success": True, "email": res}

@app.post("/api/emails/cleanup")
def cleanup_unstarred_emails_endpoint(force_all: bool = False):
    """
    Cleans up unstarred emails older than 24 hours (or all if force_all=True).
    Starred emails are ALWAYS retained forever.
    """
    count = cleanup_unstarred_emails(force_all=force_all)
    return {"success": True, "deleted_count": count}

@app.get("/api/events")
def get_events():
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM events ORDER BY start_time ASC")
        rows = cursor.fetchall()
        return [dict(r) for r in rows]

@app.get("/api/overview")
async def get_overview():
    """Aggregates all key information for the Command Center dashboard."""
    now = datetime.now()
    current_day = now.weekday() # 0 = Monday

    with get_db() as conn:
        cursor = conn.cursor()
        # Today's classes
        cursor.execute("SELECT * FROM timetable WHERE day_of_week = ? ORDER BY start_time ASC", (current_day,))
        today_classes = [dict(r) for r in cursor.fetchall()]

        # Total unread email count
        cursor.execute("SELECT COUNT(*) FROM emails WHERE is_read = 0")
        unread_row = cursor.fetchone()
        unread_emails_count = unread_row[0] if unread_row else 0

        # Urgent / Priority / Recent emails for dashboard
        # Priority order: starred first, then urgent, then unread, then most recent
        cursor.execute("""
            SELECT * FROM emails 
            ORDER BY is_starred DESC, is_urgent DESC, is_read ASC, received_at DESC 
            LIMIT 6
        """)
        urgent_emails = [dict(r) for r in cursor.fetchall()]
        for em in urgent_emails:
            raw_att = em.get("attachments") or "[]"
            if isinstance(raw_att, str):
                try:
                    em["attachments"] = json.loads(raw_att)
                except Exception:
                    em["attachments"] = []

        # Upcoming events (next 5)
        cursor.execute("SELECT * FROM events ORDER BY start_time ASC LIMIT 5")
        upcoming_events = [dict(r) for r in cursor.fetchall()]

    attendance_data = get_attendance_overview()
    india_news = await fetch_india_news()

    # Calculate real-time status, progress and remaining minutes for each class
    current_time_str = now.strftime("%H:%M")
    current_minutes = now.hour * 60 + now.minute
    next_class = None
    ongoing_class = None

    for cls in today_classes:
        start_t = cls.get("start_time", "09:00")
        end_t = cls.get("end_time", "10:00")
        try:
            sh, sm = map(int, start_t.split(":"))
            eh, em = map(int, end_t.split(":"))
            start_mins = sh * 60 + sm
            end_mins = eh * 60 + em
            duration = max(1, end_mins - start_mins)
        except Exception:
            start_mins = 0
            end_mins = 0
            duration = 60

        if current_minutes >= end_mins:
            cls["status"] = "completed"
            cls["status_label"] = f"Done • Ended {end_t}"
            cls["progress_pct"] = 100
            cls["minutes_left"] = 0
            cls["minutes_until"] = 0
        elif start_mins <= current_minutes < end_mins:
            cls["status"] = "in_progress"
            mins_left = end_mins - current_minutes
            elapsed = current_minutes - start_mins
            progress = min(100, max(0, round((elapsed / duration) * 100)))
            cls["status_label"] = f"Live Now • {mins_left}m left"
            cls["progress_pct"] = progress
            cls["minutes_left"] = mins_left
            cls["minutes_until"] = 0
            ongoing_class = cls
        else:
            cls["status"] = "upcoming"
            mins_until = start_mins - current_minutes
            cls["status_label"] = f"Starts {start_t} (in {mins_until}m)"
            cls["progress_pct"] = 0
            cls["minutes_left"] = 0
            cls["minutes_until"] = mins_until
            if not next_class:
                next_class = cls

    return {
        "current_time": current_time_str,
        "current_day": current_day,
        "today_classes": today_classes,
        "ongoing_class": ongoing_class,
        "next_class": next_class,
        "attendance_summary": attendance_data,
        "urgent_emails": urgent_emails,
        "unread_emails_count": unread_emails_count,
        "upcoming_events": upcoming_events,
        "india_news": india_news[:5],
        "accounts": get_accounts()
    }
