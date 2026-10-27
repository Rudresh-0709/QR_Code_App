"""Bounded, ephemeral artifact store; previews have no persistence/analytics side effects."""
from __future__ import annotations
from collections import OrderedDict
from dataclasses import dataclass
import copy
import hashlib
import io
import json
from threading import RLock
import time
from uuid import uuid4
from PIL import Image


@dataclass(frozen=True)
class Artifact:
    png: bytes
    svg: str | None
    payload: str
    report: dict
    fingerprint: str
    created: float


_STORE: OrderedDict[str, Artifact] = OrderedDict()
_LOCK = RLock()
MAX_BYTES = 64 * 1024 * 1024
TTL_SECONDS = 1800


def remember_artifact(image, svg, payload, report):
    buf = io.BytesIO()
    image.save(buf, format="PNG")
    png = buf.getvalue()
    fingerprint = hashlib.sha256(png + (svg or "").encode() + payload.encode()).hexdigest()
    artifact = Artifact(png, svg, payload, copy.deepcopy(report), fingerprint, time.monotonic())
    id_ = uuid4().hex
    with _LOCK:
        for key in list(_STORE):
            if time.monotonic() - _STORE[key].created > TTL_SECONDS: del _STORE[key]
        _STORE[id_] = artifact
        def size(a): return len(a.png) + len((a.svg or "").encode())
        while len(_STORE) > 24 or sum(size(a) for a in _STORE.values()) > MAX_BYTES:
            _STORE.popitem(last=False)
    return {"artifact_id": id_, "artifact_fingerprint": fingerprint, "artifact_expires_in": TTL_SECONDS}


def get_artifact(id_, fingerprint=None):
    with _LOCK:
        artifact = _STORE.get(id_)
        if artifact is None or time.monotonic() - artifact.created > TTL_SECONDS:
            _STORE.pop(id_, None)
            raise KeyError("Artifact expired or unavailable. Generate again.")
        if fingerprint is not None and fingerprint != artifact.fingerprint:
            raise ValueError("Artifact fingerprint does not match.")
        return artifact


def raster_svg(image):
    from app.engine.vector_canvas import compose_svg, raster_element
    return compose_svg([raster_element(image)], image.width, image.height)


def find_poppler_tool(name: str = "pdftoppm") -> str | None:
    import shutil
    import os
    from pathlib import Path
    exe = shutil.which(name)
    if exe:
        return exe
    # Refresh PATH from Windows Registry if process environment PATH is stale
    try:
        import winreg
        for root in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
            sub = r"Environment" if root == winreg.HKEY_CURRENT_USER else r"SYSTEM\CurrentControlSet\Control\Session Manager\Environment"
            try:
                with winreg.OpenKey(root, sub) as k:
                    val, _ = winreg.QueryValueEx(k, "Path")
                    for part in val.split(os.pathsep):
                        p_str = part.strip()
                        if p_str and p_str not in os.environ.get("PATH", ""):
                            os.environ["PATH"] = p_str + os.pathsep + os.environ.get("PATH", "")
            except Exception:
                pass
    except Exception:
        pass
    exe = shutil.which(name)
    if exe:
        return exe
    # Candidate search in common installation locations
    local_app_data = os.environ.get("LOCALAPPDATA")
    if local_app_data:
        winget_pkg = Path(local_app_data) / "Microsoft" / "WinGet" / "Packages"
        if winget_pkg.is_dir():
            for cand_dir in list(winget_pkg.glob("**/Library/bin")) + list(winget_pkg.glob("**/bin")):
                target = cand_dir / (name + ".exe")
                if target.is_file():
                    if str(cand_dir) not in os.environ.get("PATH", ""):
                        os.environ["PATH"] = str(cand_dir) + os.pathsep + os.environ.get("PATH", "")
                    return shutil.which(name)
    return shutil.which(name)


def export_artifact(artifact, format_, width_mm=100):
    """Return exact bytes and a decoded raster of the final export composition."""
    import cairosvg
    image = Image.open(io.BytesIO(artifact.png)).convert("RGBA")
    if format_ in ("svg", "pdf"):
        svg = artifact.svg or raster_svg(image)
        # Re-rasterize the exported geometry, rather than checking the preview again.
        check = Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode()))).convert("RGBA")
        if format_ == "svg": return svg.encode(), "image/svg+xml", check
        data = cairosvg.svg2pdf(bytestring=svg.encode(), output_width=width_mm * 96 / 25.4)
        # Verify the actual PDF bytes through an independent PDF renderer, including page composition.
        import shutil
        import subprocess
        import tempfile
        from pathlib import Path
        executable = find_poppler_tool("pdftoppm")
        if not executable:
            raise ValueError("PDF final checks require Poppler pdftoppm on PATH.")
        with tempfile.TemporaryDirectory(prefix="qr-pdf-check-") as directory:
            source = Path(directory) / "export.pdf"
            target = Path(directory) / "page"
            source.write_bytes(data)
            subprocess.run([executable, "-singlefile", "-scale-to", str(max(image.size)), "-png", str(source), str(target)],
                           check=True, capture_output=True, timeout=30)
            with Image.open(target.with_suffix(".png")) as rendered:
                check = rendered.convert("RGBA")
        return data, "application/pdf", check
    buf = io.BytesIO()
    if format_ == "jpeg":
        matte = Image.new("RGBA", image.size, "white")
        image = Image.alpha_composite(matte, image).convert("RGB")
        image.save(buf, format="JPEG", quality=95, subsampling=0)
    elif format_ == "webp": image.save(buf, format="WEBP", lossless=True)
    elif format_ == "png": return artifact.png, "image/png", image
    else: raise ValueError("Unsupported export format.")
    data = buf.getvalue()
    return data, "image/" + format_, Image.open(io.BytesIO(data)).convert("RGBA")
