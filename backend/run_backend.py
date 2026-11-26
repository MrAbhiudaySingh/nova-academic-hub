"""Entry point for the packaged backend (PyInstaller builds this into nova-backend.exe)."""
import sys

import uvicorn

from app.main import app

if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    # Pass the app object (not "app.main:app") so the frozen exe needs no import-by-string
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="info")
