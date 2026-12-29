#!/usr/bin/env python3
"""Stub docker for disk-prevention tests. Never talks to a daemon."""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

ROOT = Path(os.environ["FAKE_DOCKER_DIR"])
LOG = Path(os.environ["FAKE_DOCKER_LOG"])
REPO = "ghcr.io/ortix008/xv-aisle-store"


def log(argv: list[str]) -> None:
    LOG.parent.mkdir(parents=True, exist_ok=True)
    with LOG.open("a", encoding="utf-8") as fh:
        fh.write(" ".join(argv) + "\n")


def load_images() -> dict:
    path = ROOT / "images.json"
    if not path.exists():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))


def save_images(images: dict) -> None:
    (ROOT / "images.json").write_text(json.dumps(images, indent=2) + "\n", encoding="utf-8")


def load_containers() -> list:
    path = ROOT / "containers.json"
    if not path.exists():
        return []
    return json.loads(path.read_text(encoding="utf-8"))


def save_containers(rows: list) -> None:
    (ROOT / "containers.json").write_text(json.dumps(rows, indent=2) + "\n", encoding="utf-8")


def find_image(images: dict, key: str):
    if key in images:
        return key, images[key]
    if not key.startswith("sha256:") and f"sha256:{key}" in images:
        kid = f"sha256:{key}"
        return kid, images[kid]
    for img_id, row in images.items():
        tags = row.get("RepoTags") or []
        if key in tags:
            return img_id, row
        if key == img_id.replace("sha256:", ""):
            return img_id, row
    return None, None


def format_inspect(obj: dict, fmt: str) -> str:
    if fmt == "{{.Image}}":
        return str(obj.get("Image", ""))
    if fmt == "{{.State.Running}}":
        return "true" if obj.get("Running") else "false"
    labels = ((obj.get("Config") or {}).get("Labels")) or {}
    if fmt == '{{index .Config.Labels "org.opencontainers.image.revision"}}':
        return str(labels.get("org.opencontainers.image.revision") or "")
    if fmt == "{{json (index .Config \"Labels\")}}":
        return json.dumps(labels if labels else None)
    if fmt == "{{index .RepoDigests 0}}":
        digests = obj.get("RepoDigests") or []
        return str(digests[0]) if digests else ""
    if fmt == "{{.Id}}":
        return str(obj.get("Id", ""))
    raise SystemExit(f"unsupported format: {fmt}")


def main(argv: list[str]) -> int:
    log(argv)
    if os.environ.get("FAKE_DOCKER_FAIL_LIST") == "1" and (
        argv[:3] == ["image", "ls", "-aq"] or argv[:2] == ["ps", "-aq"]
    ):
        print("list failed", file=sys.stderr)
        return 1

    images = load_images()
    containers = load_containers()

    if argv[:1] == ["compose"]:
        # docker compose -p xvaisle <cmd> ...
        if "ps" in argv and "-q" in argv:
            store = next((c for c in containers if c.get("service") == "store" and c.get("running")), None)
            if store:
                print(store["id"])
            return 0
        if "pull" in argv:
            return 0
        if "up" in argv:
            tag = os.environ.get("IMAGE_TAG", "")
            img_id, row = find_image(images, f"{REPO}:{tag}")
            if img_id is None:
                print("image not found", file=sys.stderr)
                return 1
            store = next((c for c in containers if c.get("service") == "store"), None)
            if store is None:
                store = {"id": "store1", "service": "store", "running": True, "Image": img_id}
                containers.append(store)
            else:
                store["Image"] = img_id
                store["running"] = True
            save_containers(containers)
            if os.environ.get("FAKE_DEPLOY_UNHEALTHY") == "1":
                (ROOT / "unhealthy").write_text("1\n", encoding="utf-8")
            else:
                unhealthy = ROOT / "unhealthy"
                if unhealthy.exists():
                    unhealthy.unlink()
            return 0
        print("unsupported compose", argv, file=sys.stderr)
        return 1

    if argv[:2] == ["image", "ls"]:
        for img_id in images:
            print(img_id)
        return 0

    if argv[:2] == ["ps", "-aq"] or argv[:1] == ["ps"]:
        for row in containers:
            print(row["id"])
        return 0

    if argv[:1] == ["inspect"] or argv[:2] == ["image", "inspect"]:
        args = argv[1:] if argv[0] == "inspect" else argv[2:]
        fmt = None
        if args[:1] == ["--format"]:
            fmt = args[1]
            key = args[2]
        else:
            key = args[0]
        # container inspect
        container = next((c for c in containers if c["id"] == key), None)
        if argv[0] == "inspect" and container is not None:
            obj = {"Id": container["id"], "Image": container["Image"], "Running": container.get("running", False)}
            if fmt:
                print(format_inspect(obj, fmt))
            else:
                print(json.dumps([obj]))
            return 0
        img_id, row = find_image(images, key)
        if row is None:
            print("No such image", file=sys.stderr)
            return 1
        obj = dict(row)
        obj["Id"] = img_id
        if fmt:
            print(format_inspect(obj, fmt))
        else:
            print(json.dumps([obj]))
        return 0

    if argv[:2] == ["image", "rm"]:
        if any(a in ("-f", "--force") for a in argv):
            print("forced removal is not allowed", file=sys.stderr)
            return 1
        ref = argv[2]
        fail_refs = set()
        fail_path = ROOT / "rm_fail"
        if fail_path.exists():
            fail_refs = {line.strip() for line in fail_path.read_text(encoding="utf-8").splitlines() if line.strip()}
        if ref in fail_refs:
            print("removal failed", file=sys.stderr)
            return 1
        img_id, row = find_image(images, ref)
        if row is None:
            print("No such image", file=sys.stderr)
            return 1
        # refuse if a container still uses it
        if any(c.get("Image") == img_id for c in containers):
            print("image is in use", file=sys.stderr)
            return 1
        del images[img_id]
        save_images(images)
        print(ref)
        return 0

    if argv[:1] in (["image"],) and len(argv) > 1 and argv[1] in ("prune",):
        print("prune is not allowed", file=sys.stderr)
        return 1
    if argv[:1] in (["system"],) and len(argv) > 1 and argv[1] == "prune":
        print("prune is not allowed", file=sys.stderr)
        return 1
    if argv[:1] in (["builder"],) and len(argv) > 1 and argv[1] == "prune":
        print("prune is not allowed", file=sys.stderr)
        return 1
    if argv[:1] == ["volume"]:
        print("volume commands are not allowed", file=sys.stderr)
        return 1

    print("unsupported docker command: " + " ".join(argv), file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
