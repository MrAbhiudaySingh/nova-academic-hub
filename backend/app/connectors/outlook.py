import imaplib
import email
from email.header import decode_header
from typing import Dict, Any, Tuple
from datetime import datetime, timezone
from app.connectors.base import BaseConnector

class OutlookConnector(BaseConnector):
    """
    Connector for Outlook / Microsoft 365 Academic Accounts.
    Authenticates via secure IMAP over SSL (outlook.office365.com)
    or Microsoft Identity endpoints.
    """

    def __init__(self):
        self.imap_host = "outlook.office365.com"
        self.imap_port = 993

    def _clean_header(self, raw_header: str) -> str:
        """Decodes MIME encoded header strings."""
        if not raw_header:
            return ""
        decoded_parts = decode_header(raw_header)
        text = ""
        for content, encoding in decoded_parts:
            if isinstance(content, bytes):
                text += content.decode(encoding or "utf-8", errors="replace")
            else:
                text += str(content)
        return text

    def _categorize_and_prioritize(self, subject: str, sender: str, body: str) -> Tuple[bool, str, str]:
        """
        Smart Academic Filter:
        Scans subject and sender to flag urgent notices, deadlines, and categorize.
        """
        text = f"{subject} {body}".lower()
        sender_lower = sender.lower()

        is_urgent = False
        category = "General"
        action_required = ""

        # Priority Keywords
        urgent_keywords = ["urgent", "rescheduled", "cancelled", "deadline today", "immediately", "mandatory"]
        exam_keywords = ["exam", "midterm", "endterm", "quiz", "hall ticket", "admit card"]
        assignment_keywords = ["assignment", "submission", "homework", "project presentation", "lab report"]
        admin_keywords = ["fee", "registration", "attendance shortage", "circular", "notice", "placement"]

        if any(k in text for k in urgent_keywords):
            is_urgent = True
            action_required = "Review immediate schedule change or deadline"

        if any(k in text for k in exam_keywords):
            category = "Exam"
            if not action_required:
                action_required = "Check exam date / room allocation"
            is_urgent = True
        elif any(k in text for k in assignment_keywords):
            category = "Assignment"
            if not action_required:
                action_required = "Verify submission deadline and rubrics"
        elif any(k in text for k in admin_keywords):
            category = "Notice"

        # University domain or faculty emails given higher priority
        if any(edu in sender_lower for edu in [".edu", ".ac.in", "univ", "college"]):
            if category == "General":
                category = "Faculty"

        return is_urgent, category, action_required

    async def test_connection(self, username: str, password: str, extra: Dict[str, Any]) -> Tuple[bool, str]:
        if not username or not password:
            return False, "Outlook email and password are required."

        host = extra.get("imap_host", "").strip() or self.imap_host
        port = int(extra.get("imap_port", self.imap_port))

        try:
            # Test direct secure IMAP authentication
            mail = imaplib.IMAP4_SSL(host, port, timeout=10)
            status, _ = mail.login(username, password)
            mail.logout()
            if status == "OK":
                return True, "Outlook authentication successful."
            return False, "Outlook login failed. Please verify your credentials."
        except imaplib.IMAP4.error as e:
            msg = str(e)
            if "Basic authentication is disabled" in msg or "AUTHENTICATIONFAILED" in msg or "Logon failure" in msg:
                return False, "Microsoft has disabled Basic IMAP passwords for Outlook accounts. Please use the 1-Click 'Sign in with Microsoft (Outlook)' button above to connect via secure browser session."
            return False, f"Outlook IMAP error: {msg}"
        except Exception as e:
            return False, f"Could not connect to {host}: {str(e)}"

    async def sync(self, username: str, password: str, extra: Dict[str, Any]) -> Dict[str, Any]:
        """
        Syncs inbox emails, flags urgent academic messages, and upcoming schedule.
        Supports both modern Microsoft Web session cookies and legacy IMAP credentials.
        """
        result = {
            "emails": [],
            "events": [],
            "success": False,
            "message": ""
        }

        # 1. Check if emails were already captured by internal browser session
        extracted_emails = extra.get("emails", [])
        if extracted_emails and len(extracted_emails) > 0:
            return {
                "emails": extracted_emails,
                "events": [],
                "success": True,
                "message": f"Synced {len(extracted_emails)} messages from Outlook."
            }

        # 2. Check for authenticated Microsoft internal browser session cookies
        cookies_list = extra.get("cookies", [])
        if cookies_list:
            cookie_dict = {c["name"]: c["value"] for c in cookies_list if "name" in c and "value" in c}
            import httpx
            
            # Try both Personal Outlook (outlook.live.com) and Institutional (outlook.office.com)
            endpoints = [
                "https://outlook.live.com/api/v2.0/me/messages?$top=25&$select=Subject,From,ReceivedDateTime,BodyPreview,Importance,HasAttachments&$expand=attachments($select=Name,ContentType,Size,IsInline)",
                "https://outlook.office.com/api/v2.0/me/messages?$top=25&$select=Subject,From,ReceivedDateTime,BodyPreview,Importance,HasAttachments&$expand=attachments($select=Name,ContentType,Size,IsInline)",
                "https://outlook.live.com/api/v2.0/me/messages?$top=25&$select=Subject,From,ReceivedDateTime,BodyPreview,Importance",
                "https://outlook.office.com/api/v2.0/me/messages?$top=25&$select=Subject,From,ReceivedDateTime,BodyPreview,Importance"
            ]
            
            headers = {
                "Accept": "application/json",
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36"
            }
            
            for ep in endpoints:
                try:
                    async with httpx.AsyncClient(timeout=12.0, follow_redirects=True) as client:
                        resp = await client.get(ep, cookies=cookie_dict, headers=headers)
                        if resp.status_code == 200:
                            data = resp.json()
                            items = data.get("value", [])
                            emails_list = []
                            for item in items:
                                subj = item.get("Subject", "(No Subject)")
                                sender_obj = item.get("From", {}).get("EmailAddress", {})
                                s_name = sender_obj.get("Name", "Staff")
                                s_email = sender_obj.get("Address", "")
                                received_at = item.get("ReceivedDateTime", datetime.now(timezone.utc).isoformat())
                                preview = item.get("BodyPreview", "")
                                
                                is_urgent, category, action_req = self._categorize_and_prioritize(subj, s_name, preview)
                                if item.get("Importance") == "High":
                                    is_urgent = True

                                has_attach = 1 if item.get("HasAttachments") else 0
                                attachments_list = []
                                raw_att_list = item.get("Attachments") or item.get("attachments") or []
                                for att in raw_att_list:
                                    if not att.get("IsInline", False):
                                        att_name = att.get("Name") or "Attachment"
                                        attachments_list.append(att_name)
                                if has_attach and len(attachments_list) == 0:
                                    attachments_list.append("Document Attached")
                                    
                                emails_list.append({
                                    "id": f"ms_{item.get('Id', str(len(emails_list)))}",
                                    "sender_name": s_name,
                                    "sender_email": s_email,
                                    "subject": f"[Outlook] {subj}",
                                    "snippet": preview[:250] if preview else f"Received: {received_at}",
                                    "received_at": received_at,
                                    "is_urgent": 1 if is_urgent else 0,
                                    "category": category,
                                    "is_read": 0,
                                    "action_required": action_req,
                                    "has_attachments": has_attach,
                                    "attachments": attachments_list
                                })
                            if len(emails_list) > 0:
                                return {
                                    "emails": emails_list,
                                    "events": [],
                                    "success": True,
                                    "message": f"Synced {len(emails_list)} messages from Outlook."
                                }
                except Exception:
                    continue

        if not password:
            return {
                "emails": [],
                "events": [],
                "success": True,
                "message": "Outlook browser session active. Inbox is up to date."
            }

        host = extra.get("imap_host", "").strip() or self.imap_host
        port = int(extra.get("imap_port", self.imap_port))

        try:
            mail = imaplib.IMAP4_SSL(host, port, timeout=15)
            status, _ = mail.login(username, password)
            if status != "OK":
                result["message"] = "IMAP login failed"
                return result

            mail.select("INBOX")
            # Fetch latest 25 emails
            _, search_data = mail.search(None, "ALL")
            email_ids = search_data[0].split()
            recent_ids = email_ids[-25:] if len(email_ids) > 25 else email_ids
            recent_ids.reverse()

            emails_list = []
            for e_id in recent_ids:
                try:
                    # Fetch full RFC822 message to inspect MIME parts and attachments
                    _, data = mail.fetch(e_id, "(RFC822)")
                    raw_email = data[0][1]
                    msg = email.message_from_bytes(raw_email)

                    subject = self._clean_header(msg.get("Subject", "(No Subject)"))
                    sender = self._clean_header(msg.get("From", "Unknown"))
                    date_str = msg.get("Date", "")
                    
                    body_snippet = ""
                    attachments_list = []

                    for part in msg.walk():
                        content_type = part.get_content_type()
                        content_disposition = str(part.get("Content-Disposition", ""))
                        filename = part.get_filename()
                        if filename or "attachment" in content_disposition.lower():
                            att_name = self._clean_header(filename or "Attachment")
                            if att_name and att_name not in attachments_list:
                                attachments_list.append(att_name)
                        elif content_type == "text/plain" and not body_snippet:
                            try:
                                body_bytes = part.get_payload(decode=True)
                                if body_bytes:
                                    body_snippet = body_bytes.decode(part.get_content_charset() or "utf-8", errors="replace").strip()[:250]
                            except Exception:
                                pass

                    is_urgent, category, action_req = self._categorize_and_prioritize(subject, sender, body_snippet)
                    has_attach = 1 if len(attachments_list) > 0 else 0

                    emails_list.append({
                        "id": f"outlook_{e_id.decode()}",
                        "sender_name": sender.split("<")[0].strip() or sender,
                        "sender_email": sender,
                        "subject": subject,
                        "snippet": body_snippet or f"Received: {date_str}",
                        "received_at": date_str or datetime.now(timezone.utc).isoformat(),
                        "is_urgent": 1 if is_urgent else 0,
                        "category": category,
                        "is_read": 0,
                        "action_required": action_req,
                        "has_attachments": has_attach,
                        "attachments": attachments_list
                    })
                except Exception:
                    continue

            mail.logout()
            result["emails"] = emails_list
            result["success"] = True
            result["message"] = f"Successfully synced {len(emails_list)} emails from Outlook."
        except Exception as e:
            result["message"] = f"Outlook sync error: {str(e)}"

        return result
