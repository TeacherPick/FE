import json
from unittest import TestCase
from unittest.mock import patch

from app.core import Settings
from app.services.auth import send_reset_email


class MailTest(TestCase):
    def setUp(self):
        self.settings = Settings(_env_file=None, smtp_sender="sender@example.com", brevo_api_key="stub")
        self.connection = patch("http.client.HTTPSConnection").start().return_value
        self.addCleanup(patch.stopall)
        self.response = self.connection.getresponse.return_value

    def test_accepted(self):
        self.response.status = 201
        self.response.read.return_value = b'{"messageId":"test"}'
        send_reset_email(self.settings, "to@example.com", "012345")
        method, path, body, headers = self.connection.request.call_args.args
        self.assertEqual((method, path), ("POST", "/v3/smtp/email"))
        self.assertEqual(headers["api-key"], "stub")
        self.assertEqual(json.loads(body)["to"], [{"email": "to@example.com"}])
        self.assertIn("012345", json.loads(body)["textContent"])
        self.connection.close.assert_called_once()

    def test_rejected(self):
        for status, body in [(401, b""), (429, b""), (201, b"{}"), (201, b"invalid")]:
            with self.subTest(status=status, body=body):
                self.response.status = status
                self.response.read.return_value = body
                with self.assertRaises(OSError):
                    send_reset_email(self.settings, "to@example.com", "012345")
