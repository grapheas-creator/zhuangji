"""Play through the real client in a disposable headless tab. Run from the repository root."""
import argparse
import json
import statistics
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tests"))
from test_game import GameTests


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--days", type=int, default=90)
    parser.add_argument("--seeds", type=int, default=5)
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    if min(args.days, args.seeds) < 1:
        parser.error("days and seeds must be positive")
    suite = GameTests()
    GameTests.setUpClass()
    try:
        suite.setUp()
        simulation = (ROOT / "tests/economy-sim.js").read_text()
        data = suite.js(simulation, {"seeds": args.seeds, "days": args.days})
        suite.tearDown()
    finally:
        suite.doCleanups()
        GameTests.doClassCleanups()
    if args.report:
        args.report.write_text(json.dumps(data, ensure_ascii=False, indent=2))
    print(data["stats"])
    print("mode   strategy       cash_min  median     max   ending_in_arrears  repaid")
    for diff, style in dict.fromkeys((r["diff"], r["style"]) for r in data["result"]):
        runs = [r for r in data["result"] if (r["diff"], r["style"]) == (diff, style)]
        cash = [r["cash"] for r in runs]
        late = sum(r["owed"] > 0 for r in runs)
        repaid = sum(r["repaid"] for r in runs)
        print(f"{diff:8} {style:10} {min(cash):8} {statistics.median(cash):7.0f} "
              f"{max(cash):7} {late:19} {repaid:7}")


if __name__ == "__main__":
    main()
