"""Filesystem browsing routes for directory picker."""

from __future__ import annotations

import os
import string
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query

router = APIRouter(prefix="/api/fs", tags=["fs"])


@router.get("/browse")
def browse_directory(
    path: Annotated[str, Query()] = "",
) -> dict:
    """List contents of a directory for the directory picker."""
    if path == "__computer__":
        items: list[dict] = []
        if os.name == "nt":
            for letter in string.ascii_uppercase:
                drive = f"{letter}:\\"
                if os.path.exists(drive):
                    items.append({"name": drive, "is_dir": True})
        else:
            items.append({"name": "/", "is_dir": True})
        return {"path": "__computer__", "items": items}

    target = path or os.path.expanduser("~")
    target = os.path.normpath(target)

    if not os.path.isdir(target):
        raise HTTPException(status_code=404, detail="Not a directory")

    items = []
    try:
        for entry in os.scandir(target):
            items.append({"name": entry.name, "is_dir": entry.is_dir()})
    except PermissionError:
        raise HTTPException(status_code=403, detail="Permission denied")
    except OSError as e:
        raise HTTPException(status_code=500, detail=str(e))

    items.sort(key=lambda x: (not x["is_dir"], x["name"].lower()))

    return {"path": target, "items": items}
