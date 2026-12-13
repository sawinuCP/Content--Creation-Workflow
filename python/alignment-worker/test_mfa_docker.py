"""Unit tests for pure MFA docker logic (no Docker required)."""
from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import mfa_docker  # noqa: E402


BASE_CFG = {
    "mode": "auto",
    "image": "mmcauliffe/montreal-forced-aligner:v3.4.4",
    "imageDigest": "",
    "cpus": "3",
    "memory": "3g",
    "network": "none",
    "acousticModel": "english_mfa",
    "dictionary": "english_us_mfa",
    "modelsRelDir": "models/mfa",
    "timeoutSec": 600,
}


class MfaConfigTests(unittest.TestCase):
    def test_env_flag_forces_mode(self) -> None:
        with mock.patch.dict(os.environ, {"CONTENT_WORKFLOW_MFA": "1"}):
            self.assertEqual(mfa_docker.mfa_mode(BASE_CFG), "on")
        with mock.patch.dict(os.environ, {"CONTENT_WORKFLOW_MFA": "0"}):
            self.assertEqual(mfa_docker.mfa_mode(BASE_CFG), "off")
        with mock.patch.dict(os.environ, {}, clear=False):
            os.environ.pop("CONTENT_WORKFLOW_MFA", None)
            self.assertEqual(mfa_docker.mfa_mode({**BASE_CFG, "mode": "auto"}), "auto")

    def test_invalid_mode_falls_back_to_auto(self) -> None:
        os.environ.pop("CONTENT_WORKFLOW_MFA", None)
        self.assertEqual(mfa_docker.mfa_mode({**BASE_CFG, "mode": "weird"}), "auto")

    def test_image_ref_uses_digest(self) -> None:
        cfg = {**BASE_CFG, "imageDigest": "sha256:abc123"}
        self.assertEqual(
            mfa_docker.image_ref(cfg),
            "mmcauliffe/montreal-forced-aligner:v3.4.4@sha256:abc123",
        )
        # An image that already carries a digest is not double-suffixed.
        cfg2 = {**BASE_CFG, "image": "img@sha256:existing", "imageDigest": "sha256:new"}
        self.assertEqual(mfa_docker.image_ref(cfg2), "img@sha256:existing")

    def test_docker_run_args_are_fixed_and_limited(self) -> None:
        with tempfile.TemporaryDirectory() as host:
            args = mfa_docker.docker_run_args(
                BASE_CFG,
                "echo hi",
                [(Path(host), "/data")],
                network="none",
                name="cw-mfa-test",
            )
        self.assertEqual(args[:2], ["docker", "run"])
        self.assertIn("--rm", args)
        self.assertIn("--cpus", args)
        self.assertIn("3", args)
        self.assertIn("--memory", args)
        self.assertIn("3g", args)
        self.assertIn("--network", args)
        self.assertIn("none", args)
        self.assertIn("cw-mfa-test", args)
        self.assertIn("MFA_ROOT_DIR=/mfa", args)
        self.assertEqual(args[-3:], ["bash", "-lc", "echo hi"])
        self.assertEqual(args[-4], mfa_docker.image_ref(BASE_CFG))

    def test_mode_off_preflight_does_not_touch_docker(self) -> None:
        with mock.patch.dict(os.environ, {"CONTENT_WORKFLOW_MFA": "0"}):
            pf = mfa_docker.preflight(BASE_CFG)
        self.assertFalse(pf["ok"])
        self.assertEqual(pf["code"], "MFA_OFF")
        self.assertEqual(pf["mode"], "off")

    def test_models_ready_marker(self) -> None:
        with tempfile.TemporaryDirectory() as root, mock.patch.dict(
            os.environ, {"CONTENT_WORKFLOW_ROOT": root}, clear=False
        ):
            cfg = {**BASE_CFG, "modelsRelDir": "models/mfa"}
            self.assertFalse(mfa_docker.models_ready(cfg))
            marker = Path(root) / "models" / "mfa" / ".models-ready"
            marker.parent.mkdir(parents=True, exist_ok=True)
            marker.write_text("english_mfa\nenglish_us_mfa\n", encoding="utf-8")
            self.assertTrue(mfa_docker.models_ready(cfg))


if __name__ == "__main__":
    unittest.main()
