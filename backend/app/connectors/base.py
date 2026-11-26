from abc import ABC, abstractmethod
from typing import Dict, Any, Tuple

class BaseConnector(ABC):
    """Abstract connector for academic services (Camu, Outlook, etc.)."""

    @abstractmethod
    async def test_connection(self, username: str, password: str, extra: Dict[str, Any]) -> Tuple[bool, str]:
        """Validates credentials. Returns (success, error_or_success_message)."""
        pass

    @abstractmethod
    async def sync(self, username: str, password: str, extra: Dict[str, Any]) -> Dict[str, Any]:
        """Fetches latest data from the service."""
        pass
