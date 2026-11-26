import sqlite3
from app.config import DB_PATH

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    with get_db() as conn:
        cursor = conn.cursor()
        
        # Accounts (Camu, Outlook)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS accounts (
                service_id TEXT PRIMARY KEY,
                username TEXT NOT NULL,
                encrypted_password TEXT NOT NULL,
                extra_params TEXT DEFAULT '{}',
                status TEXT DEFAULT 'unconfigured',
                last_error TEXT DEFAULT '',
                last_sync_at TEXT DEFAULT ''
            );
        """)

        # Timetable
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS timetable (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                day_of_week INTEGER NOT NULL, -- 0=Monday, 6=Sunday
                subject_name TEXT NOT NULL,
                subject_code TEXT,
                faculty_name TEXT,
                room TEXT,
                start_time TEXT NOT NULL, -- HH:MM (24h)
                end_time TEXT NOT NULL,   -- HH:MM (24h)
                color_tag TEXT DEFAULT '#6366f1'
            );
        """)

        # Attendance
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS attendance (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                subject_name TEXT NOT NULL,
                subject_code TEXT UNIQUE,
                attended_hours INTEGER DEFAULT 0,
                total_hours INTEGER DEFAULT 0,
                percentage REAL DEFAULT 0.0,
                min_req_percentage REAL DEFAULT 75.0,
                last_updated TEXT
            );
        """)

        # Emails & Alerts
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS emails (
                id TEXT PRIMARY KEY,
                sender_name TEXT NOT NULL,
                sender_email TEXT NOT NULL,
                subject TEXT NOT NULL,
                snippet TEXT,
                received_at TEXT NOT NULL,
                is_urgent INTEGER DEFAULT 0,
                category TEXT DEFAULT 'General',
                is_read INTEGER DEFAULT 0,
                action_required TEXT DEFAULT '',
                has_attachments INTEGER DEFAULT 0,
                attachments TEXT DEFAULT '[]',
                is_starred INTEGER DEFAULT 0
            );
        """)

        # Upcoming Events / Deadlines
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS events (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                start_time TEXT NOT NULL,
                end_time TEXT,
                location TEXT DEFAULT '',
                source TEXT DEFAULT 'outlook',
                badge_type TEXT DEFAULT 'event'
            );
        """)

        # Settings (AI API Keys, Sync preferences)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
        """)

        # Student To-Do / Task items
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS todos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                text TEXT NOT NULL,
                done INTEGER DEFAULT 0,
                priority TEXT DEFAULT 'normal',
                due_date TEXT DEFAULT '',
                created_at TEXT NOT NULL
            );
        """)

        # Activity / Sync logs
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS sync_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                service_id TEXT NOT NULL,
                status TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
        """)

        # Migration: ensure emails columns exist if table was created previously
        cursor.execute("PRAGMA table_info(emails)")
        email_cols = [r["name"] for r in cursor.fetchall()]
        if "has_attachments" not in email_cols:
            cursor.execute("ALTER TABLE emails ADD COLUMN has_attachments INTEGER DEFAULT 0")
        if "attachments" not in email_cols:
            cursor.execute("ALTER TABLE emails ADD COLUMN attachments TEXT DEFAULT '[]'")
        if "is_starred" not in email_cols:
            cursor.execute("ALTER TABLE emails ADD COLUMN is_starred INTEGER DEFAULT 0")
        
        conn.commit()

init_db()
