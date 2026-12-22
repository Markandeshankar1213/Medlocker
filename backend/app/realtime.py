from dataclasses import dataclass
from typing import Iterable, Optional
from fastapi import WebSocket


@dataclass(frozen=True)
class ConnectedClient:
    websocket: WebSocket
    user_id: int
    role: str
    patient_id: Optional[int] = None
    is_approved: bool = True


class ConnectionManager:
    """Tracks authenticated WebSocket connections and delivers scoped events only to authorized recipients."""

    def __init__(self) -> None:
        self.active_connections: dict[WebSocket, ConnectedClient] = {}

    def register(
        self,
        websocket: WebSocket,
        user_id: int,
        role: str,
        patient_id: Optional[int] = None,
        is_approved: bool = True,
    ) -> None:
        self.active_connections[websocket] = ConnectedClient(
            websocket=websocket,
            user_id=user_id,
            role=role,
            patient_id=patient_id,
            is_approved=is_approved,
        )

    def disconnect(self, websocket: WebSocket) -> None:
        self.active_connections.pop(websocket, None)

    async def _send_matching(self, predicate, message: dict) -> None:
        stale: list[WebSocket] = []
        for ws, client in list(self.active_connections.items()):
            if not predicate(client):
                continue
            try:
                await ws.send_json(message)
            except Exception:
                stale.append(ws)
        for ws in stale:
            self.disconnect(ws)

    async def send_to_roles(self, roles: Iterable[str], message: dict, approved_only: bool = True) -> None:
        allowed = set(roles)
        await self._send_matching(
            lambda c: c.role in allowed and (not approved_only or c.is_approved),
            message,
        )

    async def send_to_user_and_roles(
        self,
        user_id: int,
        roles: Iterable[str],
        message: dict,
    ) -> None:
        allowed = set(roles)
        await self._send_matching(
            lambda c: c.user_id == user_id or c.role in allowed,
            message,
        )

    async def send_prescription_event(self, patient_id: int, message: dict) -> None:
        """Deliver prescription updates only to the owning patient and approved staff/admins."""
        await self._send_matching(
            lambda c: (
                (c.role == "patient" and c.patient_id == patient_id)
                or (c.role in {"doctor", "pharmacy", "admin"} and c.is_approved)
            ),
            message,
        )


manager = ConnectionManager()
