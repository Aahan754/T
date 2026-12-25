"""Authenticated, one-shot heartbeat to the JARVIS Worker API."""
from __future__ import annotations

import json
import os
import re
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen


def build_heartbeat_request(api_url: str, agent_token: str) -> Request:
    base = api_url.strip().rstrip("/")
    parsed = urlsplit(base)
    local_hosts = {"localhost", "127.0.0.1", "::1"}
    if parsed.scheme != "https" and not (parsed.scheme == "http" and parsed.hostname in local_hosts):
        raise ValueError("JARVIS_API_URL must use HTTPS (HTTP is allowed only for localhost).")
    if not parsed.hostname or parsed.username or parsed.password or parsed.path not in ("", "/") or parsed.query or parsed.fragment:
        raise ValueError("JARVIS_API_URL must be a plain Worker origin without credentials, path, query or fragment.")
    if not re.fullmatch(r"[0-9a-f]{64}", agent_token):
        raise ValueError("JARVIS_AGENT_TOKEN must be the 64-character device pairing token.")
    return Request(
        base + "/api/agent/heartbeat",
        data=b"{}",
        headers={
            "Authorization": "Bearer " + agent_token,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )


def send_heartbeat(*, timeout: float = 10.0) -> dict[str, Any]:
    """Send one heartbeat using environment-provided credentials.

    Credentials are deliberately not accepted as CLI arguments, which avoids
    placing the pairing token in shell history or process listings.
    """
    if not 1 <= timeout <= 60:
        raise ValueError("Heartbeat timeout must be between 1 and 60 seconds.")
    api_url = os.environ.get("JARVIS_API_URL", "")
    agent_token = os.environ.get("JARVIS_AGENT_TOKEN", "")
    if not api_url:
        raise ValueError("Set JARVIS_API_URL to your JARVIS Worker origin.")
    if not agent_token:
        raise ValueError("Set JARVIS_AGENT_TOKEN to the one-time device pairing token.")
    request = build_heartbeat_request(api_url, agent_token)
    try:
        with urlopen(request, timeout=timeout) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        raise RuntimeError(f"JARVIS rejected the device heartbeat (HTTP {error.code}).") from None
    except URLError:
        raise RuntimeError("Could not reach the JARVIS Worker. Check the URL and network connection.") from None
    except TimeoutError:
        raise RuntimeError("JARVIS heartbeat timed out.") from None
    if not isinstance(payload, dict) or payload.get("ok") is not True:
        raise RuntimeError("JARVIS returned an invalid heartbeat response.")
    return payload
