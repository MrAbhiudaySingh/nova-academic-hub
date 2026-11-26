from pathlib import Path
from cryptography.fernet import Fernet

import os

BASE_DIR = Path(__file__).resolve().parent.parent
# The desktop app passes a per-user folder so data survives app updates/uninstalls; source runs keep backend/data
DATA_DIR = Path(os.environ["NOVA_DATA_DIR"]) if os.environ.get("NOVA_DATA_DIR") else BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

DB_PATH = DATA_DIR / "hub.db"
KEY_FILE = DATA_DIR / ".secret.key"

def get_or_create_encryption_key() -> bytes:
    """Gets or generates a local symmetric encryption key for credential storage."""
    if KEY_FILE.exists():
        return KEY_FILE.read_bytes().strip()
    key = Fernet.generate_key()
    KEY_FILE.write_bytes(key)
    return key

ENCRYPTION_KEY = get_or_create_encryption_key()
