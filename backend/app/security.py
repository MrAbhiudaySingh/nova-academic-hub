from cryptography.fernet import Fernet
from app.config import ENCRYPTION_KEY

cipher = Fernet(ENCRYPTION_KEY)

def encrypt_credential(raw_text: str) -> str:
    """Encrypts sensitive credentials into a secure base64 string."""
    if not raw_text:
        return ""
    return cipher.encrypt(raw_text.encode("utf-8")).decode("utf-8")

def decrypt_credential(encrypted_text: str) -> str:
    """Decrypts credentials stored in the local vault."""
    if not encrypted_text:
        return ""
    try:
        return cipher.decrypt(encrypted_text.encode("utf-8")).decode("utf-8")
    except Exception:
        return ""

def mask_credential(val: str) -> str:
    """Masks secret for UI responses."""
    if not val:
        return ""
    if len(val) <= 4:
        return "••••"
    return val[:2] + "••••" + val[-2:]
