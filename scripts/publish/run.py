#!/usr/bin/env python3
"""Publica el contenido del manifiesto en Instagram. Pensado para la nube.

No lee archivos locales: todo lo que publica ya está en una URL pública (Blob).
Así puede correr en GitHub Actions sin la Mac y sin gastar build en Vercel.

Uso:
    python scripts/publish/run.py --dry-run
    python scripts/publish/run.py

Variables de entorno:
    IG_TOKEN      token de la cuenta de Instagram (META_IG_ACCESS_TOKEN_*)
    IG_USER_ID    id de la cuenta

Idempotencia: `scripts/publish/state.json` guarda el estado por serie. Una pieza
publicada no se vuelve a publicar. El archivo se escribe al final del run y el
workflow lo commitea.
"""
from __future__ import annotations

import argparse
import json
import os
import pathlib
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

ROOT = pathlib.Path(__file__).resolve().parents[2]
MANIFEST = ROOT / "scripts" / "publish" / "manifest.json"
STATE = ROOT / "scripts" / "publish" / "state.json"
GRAPH = "https://graph.instagram.com/v21.0"
TZ = "America/Mexico_City"


def graph_post(path: str, params: dict) -> dict:
    body = urllib.parse.urlencode(params).encode()
    request = urllib.request.Request(f"{GRAPH}/{path}", data=body, method="POST")
    try:
        with urllib.request.urlopen(request, timeout=180) as response:
            return json.loads(response.read().decode())
    except urllib.error.HTTPError as error:
        return {"error": error.read().decode()[:400], "status": error.code}


def graph_get(path: str) -> dict:
    with urllib.request.urlopen(f"{GRAPH}/{path}", timeout=60) as response:
        return json.loads(response.read().decode())


def wait(container: str, token: str) -> tuple[bool, dict]:
    status: dict = {}
    for _ in range(60):
        time.sleep(5)
        status = graph_get(f"{container}?fields=status_code&access_token={token}")
        if status.get("status_code") in ("FINISHED", "ERROR"):
            break
    return status.get("status_code") == "FINISHED", status


def publish(item: dict, token: str, ig: str) -> dict:
    """Crea el contenedor, espera y publica. Devuelve {ok, permalink|error}."""
    kind = item["kind"]
    media = item.get("media", [])

    if kind == "carousel":
        children = []
        for part in media:
            child = graph_post(
                f"{ig}/media",
                {"image_url": part["url"], "is_carousel_item": "true", "access_token": token},
            )
            if "id" not in child:
                return {"ok": False, "step": "child", "error": child}
            children.append(child["id"])
        created = graph_post(
            f"{ig}/media",
            {
                "media_type": "CAROUSEL",
                "children": ",".join(children),
                "caption": item.get("caption", ""),
                "access_token": token,
            },
        )
    elif kind == "story":
        part = media[0]
        payload = {"media_type": "STORIES", "access_token": token}
        payload["video_url" if part["type"] == "video" else "image_url"] = part["url"]
        created = graph_post(f"{ig}/media", payload)
    else:
        video = next((m for m in media if m["type"] == "video"), None)
        if not video:
            return {"ok": False, "step": "input", "error": "falta el video"}
        payload = {
            "media_type": "REELS",
            "video_url": video["url"],
            "caption": item.get("caption", ""),
            "share_to_feed": "true",
            "access_token": token,
        }
        cover = next((m for m in media if m["type"] == "cover"), None)
        if cover:
            payload["cover_url"] = cover["url"]
        created = graph_post(f"{ig}/media", payload)

    if "id" not in created:
        return {"ok": False, "step": "container", "error": created}

    ready, status = wait(created["id"], token)
    if not ready:
        return {"ok": False, "step": "processing", "error": status}

    published = graph_post(f"{ig}/media_publish", {"creation_id": created["id"], "access_token": token})
    if "id" not in published:
        return {"ok": False, "step": "publish", "error": published}

    media_info = graph_get(f"{published['id']}?fields=permalink&access_token={token}")
    return {"ok": True, "mediaId": published["id"], "permalink": media_info.get("permalink")}


def due(scheduled_at: str, now: datetime) -> bool:
    """La fecha viene con offset de México; se compara en UTC."""
    moment = datetime.fromisoformat(scheduled_at)
    if moment.tzinfo is None:
        raise ValueError(f"sin zona horaria: {scheduled_at}")
    return moment <= now


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", default=str(MANIFEST))
    parser.add_argument("--state", default=str(STATE))
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--now", help="ISO para simular un momento")
    args = parser.parse_args()

    manifest_path = pathlib.Path(args.manifest)
    state_path = pathlib.Path(args.state)

    if not manifest_path.exists():
        print(f"sin manifiesto en {manifest_path}", file=sys.stderr)
        sys.exit(2)

    manifest = json.loads(manifest_path.read_text())
    state = json.loads(state_path.read_text()) if state_path.exists() else {"items": {}}
    items_state: dict = state.setdefault("items", {})

    now = datetime.fromisoformat(args.now) if args.now else datetime.now(timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)

    token = os.environ.get("IG_TOKEN", "")
    ig = os.environ.get("IG_USER_ID", "")
    if not args.dry_run and (not token or not ig):
        print("faltan IG_TOKEN o IG_USER_ID", file=sys.stderr)
        sys.exit(2)

    pending = [
        item
        for item in manifest.get("items", [])
        if item.get("approved")
        and due(item["scheduledAt"], now)
        and items_state.get(item["series"], {}).get("status") != "published"
    ]

    if not pending:
        print(f"nada por publicar ({len(manifest.get('items', []))} en el manifiesto)")
        return

    failures = 0
    for item in pending:
        label = f'{item["series"]} {item["title"]}'
        if args.dry_run:
            print(f"→ publicaría {label} ({item['kind']})")
            continue

        result = publish(item, token, ig)
        if result["ok"]:
            items_state[item["series"]] = {
                "status": "published",
                "mediaId": result["mediaId"],
                "permalink": result.get("permalink"),
                "publishedAt": now.isoformat(),
            }
            print(f"✔ {label}: {result.get('permalink')}")
        else:
            failures += 1
            items_state[item["series"]] = {
                "status": "failed",
                "step": result["step"],
                "error": str(result["error"])[:300],
                "attemptedAt": now.isoformat(),
            }
            print(f"✖ {label} en {result['step']}: {str(result['error'])[:200]}")

    state_path.write_text(json.dumps(state, indent=2, ensure_ascii=False))
    if failures:
        sys.exit(1)


if __name__ == "__main__":
    main()
