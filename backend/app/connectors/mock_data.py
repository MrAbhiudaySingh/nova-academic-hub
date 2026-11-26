from datetime import datetime, timedelta, timezone
from typing import List, Dict, Any

def get_demo_timetable() -> List[Dict[str, Any]]:
    # Schedule across Monday (0) through Friday (4)
    # Color tags:
    # Purple: #8b5cf6, Indigo: #6366f1, Cyan: #06b6d4, Emerald: #10b981, Amber: #f59e0b, Rose: #f43f5e
    return [
        # Monday
        {"day_of_week": 0, "subject_name": "Distributed Operating Systems", "subject_code": "CS-401", "faculty_name": "Dr. Arvind Mehta", "room": "LH-302 (Block B)", "start_time": "09:00", "end_time": "10:30", "color_tag": "#6366f1"},
        {"day_of_week": 0, "subject_name": "Neural Networks & Deep Learning", "subject_code": "AI-403", "faculty_name": "Prof. S. Ranganathan", "room": "Lab 4 (Turing Hall)", "start_time": "10:45", "end_time": "12:15", "color_tag": "#8b5cf6"},
        {"day_of_week": 0, "subject_name": "Database Internals & Optimization", "subject_code": "CS-405", "faculty_name": "Dr. Neha Verma", "room": "LH-201", "start_time": "13:30", "end_time": "15:00", "color_tag": "#06b6d4"},
        {"day_of_week": 0, "subject_name": "Cloud Native Architecture", "subject_code": "CS-407", "faculty_name": "Prof. K. Sen", "room": "LH-105", "start_time": "15:15", "end_time": "16:45", "color_tag": "#10b981"},

        # Tuesday
        {"day_of_week": 1, "subject_name": "Computer Vision Lab", "subject_code": "AI-409", "faculty_name": "Dr. R. Kulkarni", "room": "Vision Systems Lab", "start_time": "09:30", "end_time": "12:30", "color_tag": "#ec4899"},
        {"day_of_week": 1, "subject_name": "Distributed Operating Systems", "subject_code": "CS-401", "faculty_name": "Dr. Arvind Mehta", "room": "LH-302 (Block B)", "start_time": "13:30", "end_time": "15:00", "color_tag": "#6366f1"},
        {"day_of_week": 1, "subject_name": "Engineering Economics & Ethics", "subject_code": "HS-401", "faculty_name": "Prof. Ananya Roy", "room": "Audi-2", "start_time": "15:15", "end_time": "16:45", "color_tag": "#f59e0b"},

        # Wednesday
        {"day_of_week": 2, "subject_name": "Neural Networks & Deep Learning", "subject_code": "AI-403", "faculty_name": "Prof. S. Ranganathan", "room": "LH-101", "start_time": "09:00", "end_time": "10:30", "color_tag": "#8b5cf6"},
        {"day_of_week": 2, "subject_name": "Cloud Native Architecture", "subject_code": "CS-407", "faculty_name": "Prof. K. Sen", "room": "Lab 2 (Cloud Lab)", "start_time": "10:45", "end_time": "12:45", "color_tag": "#10b981"},
        {"day_of_week": 2, "subject_name": "Database Internals & Optimization", "subject_code": "CS-405", "faculty_name": "Dr. Neha Verma", "room": "LH-201", "start_time": "14:00", "end_time": "15:30", "color_tag": "#06b6d4"},

        # Thursday
        {"day_of_week": 3, "subject_name": "Distributed Operating Systems", "subject_code": "CS-401", "faculty_name": "Dr. Arvind Mehta", "room": "OS Systems Lab", "start_time": "09:00", "end_time": "12:00", "color_tag": "#6366f1"},
        {"day_of_week": 3, "subject_name": "Engineering Economics & Ethics", "subject_code": "HS-401", "faculty_name": "Prof. Ananya Roy", "room": "Audi-2", "start_time": "13:30", "end_time": "15:00", "color_tag": "#f59e0b"},
        {"day_of_week": 3, "subject_name": "Neural Networks & Deep Learning", "subject_code": "AI-403", "faculty_name": "Prof. S. Ranganathan", "room": "LH-101", "start_time": "15:15", "end_time": "16:45", "color_tag": "#8b5cf6"},

        # Friday
        {"day_of_week": 4, "subject_name": "Database Internals & Optimization", "subject_code": "CS-405", "faculty_name": "Dr. Neha Verma", "room": "Lab 1", "start_time": "09:30", "end_time": "11:30", "color_tag": "#06b6d4"},
        {"day_of_week": 4, "subject_name": "Capstone Project Mentoring", "subject_code": "PR-499", "faculty_name": "Dean Academics / Mentor", "room": "Project Incubation Hub", "start_time": "11:45", "end_time": "13:15", "color_tag": "#10b981"},
        {"day_of_week": 4, "subject_name": "Cloud Native Architecture", "subject_code": "CS-407", "faculty_name": "Prof. K. Sen", "room": "LH-105", "start_time": "14:15", "end_time": "15:45", "color_tag": "#10b981"},
    ]

def get_demo_attendance() -> List[Dict[str, Any]]:
    return [
        {
            "subject_name": "Distributed Operating Systems",
            "subject_code": "CS-401",
            "attended_hours": 32,
            "total_hours": 36,
            "percentage": 88.89,
            "min_req_percentage": 75.0,
            "last_updated": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M")
        },
        {
            "subject_name": "Neural Networks & Deep Learning",
            "subject_code": "AI-403",
            "attended_hours": 29,
            "total_hours": 35,
            "percentage": 82.86,
            "min_req_percentage": 75.0,
            "last_updated": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M")
        },
        {
            "subject_name": "Database Internals & Optimization",
            "subject_code": "CS-405",
            "attended_hours": 23,
            "total_hours": 32,
            "percentage": 71.88,  # Below 75% - Warning state!
            "min_req_percentage": 75.0,
            "last_updated": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M")
        },
        {
            "subject_name": "Cloud Native Architecture",
            "subject_code": "CS-407",
            "attended_hours": 38,
            "total_hours": 40,
            "percentage": 95.00,
            "min_req_percentage": 75.0,
            "last_updated": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M")
        },
        {
            "subject_name": "Computer Vision Lab",
            "subject_code": "AI-409",
            "attended_hours": 18,
            "total_hours": 20,
            "percentage": 90.00,
            "min_req_percentage": 75.0,
            "last_updated": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M")
        },
        {
            "subject_name": "Engineering Economics & Ethics",
            "subject_code": "HS-401",
            "attended_hours": 20,
            "total_hours": 30,
            "percentage": 66.67,  # Critical shortage alert!
            "min_req_percentage": 75.0,
            "last_updated": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M")
        }
    ]

def get_demo_emails() -> List[Dict[str, Any]]:
    now = datetime.now()
    return [
        {
            "id": "email_1",
            "sender_name": "Prof. S. Ranganathan",
            "sender_email": "ranganathan.s@university.edu",
            "subject": "⚠️ Midterm Examination Schedule & Syllabus Breakdown (AI-403)",
            "snippet": "Dear Students, please find attached the schedule for Midterm-II taking place next Wednesday. Covers Transformers, CNN backprop, and Lab 3.",
            "received_at": (now - timedelta(hours=2)).strftime("%b %d, %I:%M %p"),
            "is_urgent": 1,
            "category": "Exam",
            "is_read": 0,
            "action_required": "Prepare cheat-sheet & review Lab 3 by Tuesday"
        },
        {
            "id": "email_2",
            "sender_name": "Camu ERP Notification System",
            "sender_email": "notifications@mycamu.com",
            "subject": "⚠️ Attendance Alert: Shortfall Notice in CS-405 & HS-401",
            "snippet": "Automated ERP Alert: Your cumulative attendance in Database Internals (71.88%) and Engineering Economics (66.67%) has fallen below the mandatory 75% threshold.",
            "received_at": (now - timedelta(hours=5)).strftime("%b %d, %I:%M %p"),
            "is_urgent": 1,
            "category": "Notice",
            "is_read": 0,
            "action_required": "Attend next 4 consecutive lectures to restore ≥ 75%"
        },
        {
            "id": "email_3",
            "sender_name": "Dr. Neha Verma",
            "sender_email": "n.verma@university.edu",
            "subject": "Project Sprint 2 Submission Link & Evaluation Rubrics",
            "snippet": "The GitHub classroom submission link for Database storage engine implementation is now live. Hard deadline is Friday 11:59 PM.",
            "received_at": (now - timedelta(hours=8)).strftime("%b %d, %I:%M %p"),
            "is_urgent": 1,
            "category": "Assignment",
            "is_read": 0,
            "action_required": "Submit repo PR before Friday 11:59 PM"
        },
        {
            "id": "email_4",
            "sender_name": "University Placement Cell",
            "sender_email": "placements@university.edu",
            "subject": "Google & Microsoft Campus Tech Talk & Internship Drive",
            "snippet": "Senior engineering leads will be conducting an offline AMA session on cloud systems architecture at the Main Auditorium.",
            "received_at": (now - timedelta(days=1)).strftime("%b %d, %I:%M %p"),
            "is_urgent": 0,
            "category": "Notice",
            "is_read": 1,
            "action_required": "Register on portal before Wednesday"
        },
        {
            "id": "email_5",
            "sender_name": "Dr. Arvind Mehta",
            "sender_email": "mehta.a@university.edu",
            "subject": "CS-401 Class Rescheduled: Extra tutorial session on Thursday",
            "snippet": "To cover the remaining synchronization primitives (semaphores vs monitors), we will have an extra 45 min tutorial following Thursday's lab.",
            "received_at": (now - timedelta(days=2)).strftime("%b %d, %I:%M %p"),
            "is_urgent": 0,
            "category": "Faculty",
            "is_read": 1,
            "action_required": "Read chapter 6 on concurrency"
        }
    ]

def get_demo_events() -> List[Dict[str, Any]]:
    now = datetime.now()
    return [
        {
            "id": "evt_1",
            "title": "AI-403 Midterm Examination",
            "start_time": (now + timedelta(days=2)).replace(hour=10, minute=0).isoformat(),
            "end_time": (now + timedelta(days=2)).replace(hour=12, minute=0).isoformat(),
            "location": "Exam Hall 3 (Block A)",
            "source": "camu_exam",
            "badge_type": "exam"
        },
        {
            "id": "evt_2",
            "title": "Database Engine Sprint 2 Deadline",
            "start_time": (now + timedelta(days=4)).replace(hour=23, minute=59).isoformat(),
            "end_time": (now + timedelta(days=4)).replace(hour=23, minute=59).isoformat(),
            "location": "Online (GitHub Classroom)",
            "source": "outlook",
            "badge_type": "deadline"
        },
        {
            "id": "evt_3",
            "title": "Cloud Systems Architecture Tech Talk",
            "start_time": (now + timedelta(days=3)).replace(hour=16, minute=0).isoformat(),
            "end_time": (now + timedelta(days=3)).replace(hour=17, minute=30).isoformat(),
            "location": "Main Auditorium",
            "source": "outlook_calendar",
            "badge_type": "event"
        },
        {
            "id": "evt_4",
            "title": "Capstone Project Review 1",
            "start_time": (now + timedelta(days=7)).replace(hour=11, minute=0).isoformat(),
            "end_time": (now + timedelta(days=7)).replace(hour=13, minute=0).isoformat(),
            "location": "Incubation Hub",
            "source": "camu_exam",
            "badge_type": "review"
        }
    ]
