"""Offline tests of the Skroutz scrape gate (scripts/checks/skroutz_gate.py). Run: venv/Scripts/python scripts/checks/test_skroutz_gate.py"""
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from skroutz_gate import decide, oldest_read  # noqa: E402

NOW = datetime(2026, 11, 10, 12, 0, tzinfo=timezone.utc)
ago = lambda h: (NOW - timedelta(hours=h)).isoformat()  # noqa: E731


class Gate(unittest.TestCase):
    def test_manual_run_always_goes(self):
        self.assertTrue(decide("workflow_dispatch", ago(1), "failure", ago(0.1), NOW)[0])

    def test_fresh_data_skips_a_scheduled_run(self):
        self.assertFalse(decide("schedule", ago(4), "success", ago(4), NOW)[0])
        self.assertFalse(decide("schedule", ago(4.9), "success", ago(5), NOW)[0])

    def test_old_data_runs(self):
        self.assertTrue(decide("schedule", ago(5.1), "success", ago(5), NOW)[0])
        self.assertTrue(decide("schedule", ago(26), "failure", ago(14), NOW)[0])

    def test_recent_failure_waits_then_retries_within_hours(self):
        self.assertFalse(decide("schedule", ago(13), "failure", ago(1), NOW)[0])
        self.assertTrue(decide("schedule", ago(13), "failure", ago(3.1), NOW)[0])

    def test_unknown_age_or_no_history_runs(self):
        self.assertTrue(decide("schedule", None, None, None, NOW)[0])
        self.assertTrue(decide("schedule", "garbage", "success", "garbage", NOW)[0])

    def test_oldest_read_skips_dead_empty_and_missing_sources(self):
        ok = lambda t, n=5: {"ok": True, "count": n, "updatedAt": t}  # noqa: E731
        srcs = {"a": ok("2026-12-06T10:00:00Z"), "b": ok("2026-12-06T08:00:00Z"), "dead": {"ok": False, "count": 9, "updatedAt": "2026-12-01T00:00:00Z"},
                "empty": ok("2026-12-02T00:00:00Z", 0)}
        self.assertEqual(oldest_read(srcs, ["a", "b", "dead", "empty", "missing"]), "2026-12-06T08:00:00Z")
        self.assertIsNone(oldest_read(srcs, ["dead", "empty", "missing"]))

    def test_own_limit(self):
        self.assertFalse(decide("schedule", ago(7), "success", ago(7), NOW, 8)[0])
        self.assertTrue(decide("schedule", ago(9), "success", ago(9), NOW, 8)[0])

    def test_failure_cooldown_beats_old_data_but_not_a_manual_run(self):
        self.assertFalse(decide("schedule", ago(30), "failure", ago(0.5), NOW)[0])
        self.assertTrue(decide("workflow_dispatch", ago(30), "failure", ago(0.5), NOW)[0])


if __name__ == "__main__":
    unittest.main()
