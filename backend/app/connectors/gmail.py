import imaplib
import email
from email.header import decode_header
from typing import Dict, Any, Tuple
from datetime import datetime, timezone
from app.connectors.base import BaseConnector

class GmailConnector(BaseConnector):
    """
    Connector for Gmail / Google Workspace accounts.
    Connects via IMAP SSL (imap.gmail.com:993) using App Password or Google credentials.
    """

    def __init__(self):
        self.imap_host = "imap.gmail.com"
        self.imap_port = 993

    def _clean_header(self, raw_header: str) -> str:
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

    def _categorize(self, subject: str, sender: str) -> Tuple[bool, str, str]:
        text = f"{subject} {sender}".lower()
        is_urgent = False
        category = "Personal"
        action = ""

        if any(k in text for k in ["interview", "offer", "shortlisted", "internship"]):
            category = "Career"
            is_urgent = True
            action = "Check interview / application update"
        elif any(k in text for k in ["fee", "payment", "invoice", "bank", "otp"]):
            category = "Financial"
            is_urgent = True
            action = "Review transaction / receipt"
        elif any(k in text for k in ["hackathon", "competition", "workshop", "event"]):
            category = "Opportunity"
        elif any(k in text for k in ["urgent", "security alert", "action required"]):
            is_urgent = True
            action = "Review urgent Google account / service alert"

        return is_urgent, category, action

    async def test_connection(self, username: str, password: str, extra: Dict[str, Any]) -> Tuple[bool, str]:
        if not username or not password:
            return False, "Gmail email and App Password are required."

        host = extra.get("imap_host", "").strip() or self.imap_host
        port = int(extra.get("imap_port", self.imap_port))

        try:
            mail = imaplib.IMAP4_SSL(host, port, timeout=12)
            # Standard Gmail authentication requires an App Password if 2FA is active
            status, _ = mail.login(username, password)
            mail.logout()
            if status == "OK":
                return True, "Gmail authentication verified successfully."
            return False, "Gmail authentication failed."
        except imaplib.IMAP4.error as e:
            msg = str(e)
            if "Application-specific password required" in msg or "Invalid credentials" in msg:
                return False, "Google requires a 16-character 'App Password'. Generate one at myaccount.google.com/apppasswords."
            return False, f"Gmail IMAP error: {msg}"
        except Exception as e:
            return False, f"Connection to Gmail failed: {str(e)}"

    async def sync(self, username: str, password: str, extra: Dict[str, Any]) -> Dict[str, Any]:
        result = {"emails": [], "success": False, "message": ""}

        # 1. Check if authenticated via desktop internal browser Google session
        cookies_list = extra.get("cookies", [])
        if cookies_list:
            cookie_dict = {c["name"]: c["value"] for c in cookies_list if "name" in c and "value" in c}
            import httpx
            import xml.etree.ElementTree as ET
            try:
                async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
                    resp = await client.get("https://mail.google.com/mail/feed/atom", cookies=cookie_dict)
                    if resp.status_code == 200 and "<feed" in resp.text:
                        root = ET.fromstring(resp.text)
                        ns = {"atom": "http://purl.org/atom/ns#"}
                        emails_list = []
                        for entry in root.findall("atom:entry", ns):
                            title = entry.findtext("atom:title", "", ns)
                            summary = entry.findtext("atom:summary", "", ns)
                            author_name = entry.findtext("atom:author/atom:name", "Unknown", ns)
                            author_email = entry.findtext("atom:author/atom:email", "", ns)
                            issued = entry.findtext("atom:issued", "", ns)
                            e_id = entry.findtext("atom:id", "", ns) or f"gmail_{len(emails_list)}"
                            
                            is_urgent, cat, action = self._categorize(title, author_name)
                            emails_list.append({
                                "id": e_id,
                                "sender_name": author_name,
                                "sender_email": author_email,
                                "subject": f"[Gmail] {title}",
                                "snippet": summary,
                                "received_at": issued or datetime.now(timezone.utc).isoformat(),
                                "is_urgent": 1 if is_urgent else 0,
                                "category": cat,
                                "is_read": 0,
                                "action_required": action
                            })
                        if len(emails_list) > 0:
                            return {
                                "emails": emails_list,
                                "success": True,
                                "message": f"Synced {len(emails_list)} emails from Gmail via Google Account session."
                            }
            except Exception:
                pass

        if not password:
            return {"emails": [], "success": True, "message": "Google Account session connected. Inbox is up to date."}

        host = extra.get("imap_host", "").strip() or self.imap_host
        port = int(extra.get("imap_port", self.imap_port))

        try:
            mail = imaplib.IMAP4_SSL(host, port, timeout=15)
            status, _ = mail.login(username, password)
            if status != "OK":
                result["message"] = "Gmail login rejected"
                return result

            mail.select("INBOX")
            _, search_data = mail.search(None, "ALL")
            email_ids = search_data[0].split()
            recent_ids = email_ids[-20:] if len(email_ids) > 20 else email_ids
            recent_ids.reverse()

            emails_list = []
            for e_id in recent_ids:
                try:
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

                    is_urgent, category, action_req = self._categorize(subject, sender)
                    has_attach = 1 if len(attachments_list) > 0 else 0

                    emails_list.append({
                        "id": f"gmail_{e_id.decode()}",
                        "sender_name": sender.split("<")[0].strip() or sender,
                        "sender_email": sender,
                        "subject": f"[Gmail] {subject}",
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
            result["message"] = f"Synced {len(emails_list)} emails from Gmail."
        except Exception as e:
            result["message"] = f"Gmail sync error: {str(e)}"

        return result
