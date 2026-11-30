#!/usr/bin/env python3
"""Check the explicit shared-source manifest and its three consumer projects."""
from pathlib import Path
import re
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SHARED = ROOT / "src/BlackjackCasino.HostShared"
MANIFEST = SHARED / "HostSharedSources.props"
PROJECTS = {
    "BlackjackCasino.NativeShell": ROOT / "src/BlackjackCasino.NativeShell/BlackjackCasino.NativeShell.csproj",
    "BlackjackCasino.Tests": ROOT / "tests/BlackjackCasino.Tests/BlackjackCasino.Tests.csproj",
    "AudioRender": ROOT / "tools/AudioRender/AudioRender.csproj",
}
CONDITION = re.compile(r"'\$\(MSBuildProjectName\)' == '([^']+)'")
PREFIX = "$(MSBuildThisFileDirectory)"


def consumers(condition):
    names = set()
    for part in condition.split(" Or "):
        match = CONDITION.fullmatch(part)
        assert match and match[1] in PROJECTS, f"Unexpected consumer condition: {condition}"
        names.add(match[1])
    return names


def check():
    memberships = {name: {} for name in PROJECTS}
    declared = set()

    def add(consumer, filename, link):
        assert (SHARED / filename).is_file(), f"Missing shared source: {filename}"
        assert filename not in memberships[consumer], f"{consumer}: duplicate source {filename}"
        assert link and link.split("/")[-1] == filename, f"{consumer}: invalid link for {filename}"
        memberships[consumer][filename] = link

    for group in ET.parse(MANIFEST).getroot().findall("ItemGroup"):
        group_consumers = consumers(group.attrib["Condition"])
        for item in group:
            assert item.tag == "Compile", f"Unexpected shared item type: {item.tag}"
            include = item.attrib["Include"]
            assert include.startswith(PREFIX), include
            filename = include[len(PREFIX):]
            assert Path(filename).name == filename and filename.endswith(".cs"), filename
            assert filename not in declared, f"Repeated manifest declaration: {filename}"
            declared.add(filename)
            links = {}
            for link in item.findall("Link"):
                names = consumers(link.attrib["Condition"])
                assert len(names) == 1, filename
                consumer = next(iter(names))
                assert consumer not in links, f"Repeated link: {filename}/{consumer}"
                links[consumer] = link.text
            assert set(links) == group_consumers, f"Missing or unexpected consumer link: {filename}"
            for consumer, link in links.items():
                add(consumer, filename, link)

    for name, project in PROJECTS.items():
        root = ET.parse(project).getroot()
        imports = [entry.attrib["Project"] for entry in root.findall("Import")]
        assert sum((project.parent / value).resolve() == MANIFEST.resolve()
                   for value in imports) == 1, f"{name}: shared-source manifest import missing or duplicated"
        for item in root.findall(".//Compile"):
            include = item.attrib["Include"]
            if "BlackjackCasino.HostShared/" not in include:
                continue
            path = (project.parent / include).resolve()
            assert path.parent == SHARED.resolve(), f"Unexpected shared source: {include}"
            assert path.name not in declared, f"{name}: source already in the common manifest: {path.name}"
            add(name, path.name, item.attrib.get("Link"))
    # These platform-neutral source files are intentionally compiled in both the
    # native host and its test assembly. Do not silently drop their test coverage.
    required = {"PlayerStateStore.cs", "PlayerProfileStore.cs", "PlayerProgressionController.cs",
                "PlayerProfileTransactionSnapshot.cs", "BlackjackModernProtocol.cs",
                "ManorPreviewProtocol.cs", "BrowserRecoverySession.cs", "CasinoUpdateService.cs"}
    for consumer in ("BlackjackCasino.NativeShell", "BlackjackCasino.Tests"):
        assert required <= memberships[consumer].keys(), f"{consumer}: essential shared sources missing"
    print("PASS: explicit HostShared source manifest; " +
          ", ".join(f"{name}={len(items)}" for name, items in memberships.items()))


if __name__ == "__main__":
    check()
