#!/usr/bin/env python3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import json
from zipfile import ZipFile
from generate_release_notes import collect, inferred_notes, order_notes, validate_entry, verify_package, fallback, player_highlights, main, MAX_ENTRIES

class PlayerNewsTests(unittest.TestCase):
    def test_scoped_dice_commits_and_paths_get_conservative_localized_copy(self):
        notes = inferred_notes([("fix(dice): internal implementation", ["frontend/src/dice/main.tsx"]),
            ("test(dice): coverage", ["frontend/tests/diceBridge.test.ts"]),
            ("ci: build", [".github/workflows/ci.yml"])], set())
        self.assertEqual(1,len(notes))
        self.assertEqual("Fivefold Dice",notes[0]["titleDe"])
        self.assertEqual("fix",notes[0]["category"])
        self.assertNotIn("internal",notes[0]["description"])

    def test_new_modes_and_technical_prefixes_are_not_lost(self):
        notes = inferred_notes([
            ("Improve investigation", ["frontend/src/hotline/investigationRegistry.ts"]),
            ("chore: ship gameplay", ["frontend/src/lobby/GambitArena.tsx", "frontend/src/lobby/ValleyScreen.tsx"]),
            ("test: regression", ["frontend/src/hotline/hollanderCase.test.ts"]),
        ], set())
        by_title = {n["title"]: n for n in notes}
        self.assertEqual({"ASTER: Night Shift", "Midnight Gambit", "Willowbrook Valley"}, set(by_title))
        self.assertIn("Register und Archiv", by_title["ASTER: Night Shift"]["descriptionDe"])
        self.assertNotIn("Casino lobby", by_title)
        self.assertEqual([], inferred_notes([("test: coverage", ["frontend/src/hotline/hollanderCase.test.ts"])], set()))

    @patch("generate_release_notes.git")
    def test_merge_only_production_delta_is_not_maintenance(self, git):
        def fake(*args):
            if args[0] == "log": return ""
            if args[0] == "diff":
                return "" if args[-1] == "docs/patchnotes/" else "frontend/src/hotline/hotlineSave.ts"
            raise AssertionError(args)
        git.side_effect = fake
        notes = collect("previous")
        self.assertEqual("ASTER: Night Shift", notes[0]["title"])
        self.assertIn("Spielstände", notes[0]["descriptionDe"])

    def test_explicit_fragments_replace_generic_copy_and_order_categories(self):
        notes = inferred_notes([("fix(dice): code",["frontend/src/dice/main.tsx"])], {"dice"})
        self.assertEqual([],notes)
        fix = validate_entry(dict(category="fix",title="Dice",titleDe="Würfel",description="Fixed a visual issue.",descriptionDe="Ein Darstellungsfehler wurde behoben."))
        feature = validate_entry(dict(category="feature",title="News",titleDe="News",description="New overview.",descriptionDe="Neue Übersicht."))
        self.assertEqual([feature,fix],order_notes([fix,feature,fix]))

    def test_maintenance_and_unknown_technical_changes_do_not_invent_features(self):
        self.assertEqual([],inferred_notes([("refactor(core): technical",["tools/example.py"])],set()))
        self.assertEqual("maintenance",order_notes([])[0]["category"])
        with self.assertRaises(ValueError):
            validate_entry({**fallback(),"title":"fix(core): raw message"})
        with self.assertRaises(ValueError):
            validate_entry({**fallback(),"descriptionDe":"x"*281})

    def test_large_release_preserves_full_changelog_and_bounds_installed_news(self):
        entries = [validate_entry(dict(category="feature" if n % 2 == 0 else "improvement",
            title=f"Change {n}", titleDe=f"Änderung {n}", description=f"Player change {n}.",
            descriptionDe=f"Spieleränderung {n}.")) for n in range(40)]
        self.assertEqual(40, len(order_notes(entries + [entries[0]])))
        self.assertEqual(order_notes(entries[:24]), player_highlights(entries[:24]))
        highlights = player_highlights(entries)
        self.assertEqual(MAX_ENTRIES, len(highlights))
        self.assertIn("17 additional entries", highlights[-1]["description"])
        self.assertIn("17 weitere Einträge", highlights[-1]["descriptionDe"])
        self.assertIn(entries[-1], highlights)
        self.assertNotIn(entries[0], highlights)
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            output, markdown = root / "release-notes.json", root / "release-notes.md"
            args = ["generate_release_notes.py", "--version", "1.0", "--channel", "development",
                    "--output-json", str(output), "--output-markdown", str(markdown)]
            with patch("sys.argv", args), patch("generate_release_notes.collect", return_value=entries), patch("generate_release_notes.git", return_value="abc"):
                main()
            data = json.loads(output.read_text(encoding="utf-8"))
            self.assertEqual(40, len(data["changes"]))
            self.assertEqual(highlights, data["playerNews"])
            text = markdown.read_text(encoding="utf-8")
            for entry in entries:
                self.assertIn(entry["title"], text)
                self.assertIn(entry["descriptionDe"], text)
            package = root / "app.zip"
            with ZipFile(package, "w") as archive: archive.write(output, "release-notes.json")
            with patch("generate_release_notes.git", return_value="abc"):
                verify_package(package, output, "1.0", "development")

    @patch("generate_release_notes.git")
    def test_release_delta_and_package_identity(self, git):
        note = fallback()
        def fake(*args):
            if args[0]=="diff": return "docs/patchnotes/new.json" if args[-1]=="docs/patchnotes/" else "frontend/src/dice/main.tsx"
            if args[0]=="show" and args[1].startswith("HEAD:"):
                return json.dumps(dict(schemaVersion=1,areas=["general"],entries=[note]))
            if args[0]=="log": return "abc"
            if args[0]=="show": return "fix(dice): private"
            if args[0]=="diff-tree": return "frontend/src/dice/main.tsx"
            if args[0]=="rev-parse": return "abc"
            raise AssertionError(args)
        git.side_effect=fake
        self.assertEqual([note],collect("previous"))
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            notes=root/"release-notes.json"
            notes.write_text(json.dumps(dict(version="1.0",channel="development",sourceCommit="abc",playerNews=[note])),encoding="utf-8")
            package=root/"app.zip"
            with ZipFile(package,"w") as archive: archive.write(notes,"release-notes.json")
            verify_package(package,notes,"1.0","development")
            with self.assertRaises(ValueError): verify_package(package,notes,"2.0","development")
            with ZipFile(package,"w") as archive: archive.writestr("release-notes.json","{}")
            with self.assertRaises(ValueError): verify_package(package,notes,"1.0","development")

if __name__=="__main__":
    unittest.main()
