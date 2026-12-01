import csv
import hashlib
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "verify-ledger.py"

class LedgerCheckerTests(unittest.TestCase):
    def _run(self, root, ledger):
        return subprocess.run(
            [sys.executable, str(SCRIPT), "--ledger", str(ledger), "--root", str(root)],
            text=True, capture_output=True, check=False,
        )

    def _write_ledger(self, root, status="not-verified", level="sampled", mutation="false", evidence="tests/evidence.txt"):
        source = root / "src" / "module.py"
        source.parent.mkdir(parents=True)
        source.write_text("value = 1\\n", encoding="utf-8")
        digest = hashlib.sha256()
        digest.update(b"src/module.py\0")
        digest.update(source.read_bytes())
        digest.update(b"\0")
        ledger = root / "ledger.tsv"
        with ledger.open("w", encoding="utf-8", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=[
                "id","property","files","sha256","verification_level","status","evidence","mutation_tested","waiver_reason"
            ], delimiter="\t")
            writer.writeheader()
            writer.writerow({
                "id":"P-1","property":"example invariant","files":"src/module.py",
                "sha256":digest.hexdigest(),"verification_level":level,"status":status,
                "evidence":evidence,"mutation_tested":mutation,"waiver_reason":""
            })
        return ledger, source

    def test_matching_fingerprint_passes_for_unverified_sampled_row(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); ledger,_=self._write_ledger(root)
            result=self._run(root,ledger)
            self.assertEqual(result.returncode,0,result.stdout+result.stderr)

    def test_changed_source_is_reported_stale(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); ledger,source=self._write_ledger(root)
            source.write_text("value = 2\\n",encoding="utf-8")
            result=self._run(root,ledger)
            self.assertIn("STALE",result.stdout)
            self.assertEqual(result.returncode,1,result.stdout+result.stderr)

    def test_verified_requires_exhaustive_mutation_and_evidence(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); ledger,_=self._write_ledger(root,status="verified",level="sampled",mutation="false",evidence="")
            result=self._run(root,ledger)
            self.assertNotEqual(result.returncode,0)
            self.assertIn("requires verification_level=exhaustive",result.stdout)
            self.assertIn("requires mutation_tested=true",result.stdout)
            self.assertIn("requires evidence",result.stdout)

    def test_waiver_requires_reason(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); ledger,_=self._write_ledger(root,status="waived",level="waived",mutation="false",evidence="")
            result=self._run(root,ledger)
            self.assertNotEqual(result.returncode,0)
            self.assertIn("requires waiver_reason",result.stdout)

if __name__ == "__main__":
    unittest.main()
