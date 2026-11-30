import unittest
from pathlib import Path
from importlib.util import module_from_spec, spec_from_file_location

MODULE_PATH = Path(__file__).resolve().parents[1] / "robot" / "request_policy.py"
spec = spec_from_file_location("jobkix_request_policy", MODULE_PATH)
policy = module_from_spec(spec)
spec.loader.exec_module(policy)


class RequestPolicyTests(unittest.TestCase):
    def test_read_methods_remain_supported(self):
        for method in ("GET", "HEAD", "OPTIONS"):
            self.assertTrue(policy.allowed_http_method(method, "/anything", []))

    def test_undeclared_post_is_blocked(self):
        self.assertFalse(policy.allowed_http_method("POST", "/search", []))

    def test_only_precise_declared_post_is_allowed(self):
        self.assertTrue(policy.allowed_http_method("POST", "/jobs/search", ["/jobs/search"]))
        self.assertFalse(policy.allowed_http_method("POST", "/accounts/delete", ["/jobs/search"]))

    def test_root_wildcard_is_not_sufficient(self):
        self.assertFalse(policy.allowed_http_method("POST", "/accounts/delete", ["/*"]))

    def test_other_write_methods_are_always_blocked(self):
        for method in ("PATCH", "DELETE", "PUT"):
            self.assertFalse(policy.allowed_http_method(method, "/jobs/search", ["/jobs/search"]))

    def test_diagnostics_strip_query_fragment_and_long_tokens(self):
        event = policy.safe_blocked_request(
            "POST",
            "https://www.naukri.com/api/search/abcdefghijklmnopqrstuvwxyz0123456789?session=abc#secret",
            "WRITE_REQUEST_BLOCKED",
            False,
        )
        self.assertEqual(event["host"], "www.naukri.com")
        self.assertEqual(event["path"], "/api/search/[redacted]")
        self.assertFalse(event["navigation"])
        self.assertNotIn("abc", repr(event))
        self.assertNotIn("secret", repr(event))

    def test_diagnostics_redact_sensitive_segments(self):
        event = policy.safe_blocked_request(
            "POST", "https://example.org/api/session/abc",
            "WRITE_REQUEST_BLOCKED", True,
        )
        self.assertEqual(event["path"], "/api/[redacted]/abc")
        self.assertTrue(event["navigation"])


if __name__ == "__main__":
    unittest.main()
