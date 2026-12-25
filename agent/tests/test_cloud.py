from __future__ import annotations

import json
import os
import unittest
from unittest.mock import patch

from jarvis_agent.cloud import build_heartbeat_request, send_heartbeat


TOKEN = "a" * 64


class CloudHeartbeatTests(unittest.TestCase):
    def test_builds_request_with_device_token(self) -> None:
        request = build_heartbeat_request("https://jarvis.example", TOKEN)
        self.assertEqual(request.full_url, "https://jarvis.example/api/agent/heartbeat")
        self.assertEqual(request.get_header("Authorization"), "Bearer " + TOKEN)
        self.assertEqual(request.get_method(), "POST")

    def test_rejects_insecure_non_local_http(self) -> None:
        with self.assertRaises(ValueError):
            build_heartbeat_request("http://jarvis.example", TOKEN)

    def test_allows_local_development_http(self) -> None:
        request = build_heartbeat_request("http://127.0.0.1:8787", TOKEN)
        self.assertEqual(request.full_url, "http://127.0.0.1:8787/api/agent/heartbeat")

    def test_rejects_invalid_token(self) -> None:
        with self.assertRaises(ValueError):
            build_heartbeat_request("https://jarvis.example", "not-a-token")

    def test_sends_one_heartbeat_from_environment(self) -> None:
        class FakeResponse:
            def __enter__(self):
                return self

            def __exit__(self, *_args):
                return False

            def read(self):
                return json.dumps({"ok": True, "device_id": "device-123"}).encode()

        with patch.dict(os.environ, {
            "JARVIS_API_URL": "https://jarvis.example",
            "JARVIS_AGENT_TOKEN": TOKEN,
        }, clear=False), patch("jarvis_agent.cloud.urlopen", return_value=FakeResponse()) as opened:
            result = send_heartbeat()
            self.assertTrue(result["ok"])
            self.assertEqual(opened.call_count, 1)
            self.assertEqual(opened.call_args.kwargs["timeout"], 10.0)


if __name__ == "__main__":
    unittest.main()
