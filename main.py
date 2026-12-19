import asyncio
import ctypes
import json
import os
import subprocess
import sys
import threading
import time
from pathlib import Path
from typing import Optional

import requests
import websockets

CDP_PORT = int(os.environ.get("TVF_CDP_PORT", "9222"))
WEB_CDP_PORT = CDP_PORT + 1 if CDP_PORT < 65535 else 9223
BASE_DIR = Path(__file__).resolve().parent
ASSETS_DIR = BASE_DIR / "assets"
DATA_DIR = Path(os.environ.get("LOCALAPPDATA", str(BASE_DIR))) / "TradingViewFree"
DATA_DIR.mkdir(parents=True, exist_ok=True)
DRAWINGS_PATH = DATA_DIR / "drawings.json"
ALERTS_PATH = DATA_DIR / "alerts.json"

JS_FILES = [
    "core/state.js",
    "i18n/en.js",
    "i18n/vi.js",
    "core/anchor.js",
    "ui/styles.js",
    "ui/bars.js",
    "ui/shapes/lines.js",
    "ui/shapes/geometry.js",
    "ui/shapes/fib.js",
    "ui/shapes/trading.js",
    "ui/modal.js",
    "draw/hit.js",
    "draw/render.js",
    "core/events.js",
]

DISK_WRITE_LOCK = asyncio.Lock()


def log(msg: str) -> None:
    ts = time.strftime("%H:%M:%S")
    print(f"[{ts}] {msg}", flush=True)


def load_overlay_js() -> str:
    parts = []
    for rel in JS_FILES:
        p = ASSETS_DIR / rel
        parts.append(p.read_text(encoding="utf-8"))
    return "\n".join(parts)


def read_seed_json() -> str:
    if not DRAWINGS_PATH.exists():
        return "{}"
    try:
        raw = DRAWINGS_PATH.read_text(encoding="utf-8").strip()
        if not raw:
            return "{}"
        json.loads(raw)
        return raw
    except Exception:
        return "{}"


async def write_drawings_atomic(payload: str) -> None:
    async with DISK_WRITE_LOCK:
        tmp = DRAWINGS_PATH.with_suffix(".json.tmp")
        tmp.write_text(payload, encoding="utf-8")
        os.replace(tmp, DRAWINGS_PATH)


def read_alerts_seed_json() -> str:
    if not ALERTS_PATH.exists():
        return "[]"
    try:
        raw = ALERTS_PATH.read_text(encoding="utf-8").strip()
        if not raw:
            return "[]"
        data = json.loads(raw)
        return raw if isinstance(data, list) else "[]"
    except Exception:
        return "[]"


async def write_alerts_atomic(payload: str) -> None:
    async with DISK_WRITE_LOCK:
        tmp = ALERTS_PATH.with_suffix(".json.tmp")
        tmp.write_text(payload, encoding="utf-8")
        os.replace(tmp, ALERTS_PATH)


def show_desktop_popup(title: str, message: str) -> None:
    log(f"[ALERT] {title}: {message}")
    if sys.platform != "win32":
        return

    def _popup() -> None:
        try:
            import winsound
            winsound.MessageBeep(winsound.MB_ICONEXCLAMATION)
        except Exception:
            pass
        try:
            # MB_OK | MB_ICONINFORMATION | MB_SYSTEMMODAL | MB_SETFOREGROUND | MB_TOPMOST
            flags = 0x00000000 | 0x00000040 | 0x00001000 | 0x00010000 | 0x00040000
            ctypes.windll.user32.MessageBoxW(0, str(message), str(title), flags)
        except Exception as e:
            log(f"Popup failed: {e}")

    threading.Thread(target=_popup, daemon=True).start()


def is_tradingview_running_windows() -> bool:
    try:
        out = subprocess.run(
            ["tasklist", "/FI", "IMAGENAME eq TradingView.exe", "/NH"],
            capture_output=True,
            text=True,
            creationflags=0x08000000,
        )
        return "TradingView.exe" in out.stdout
    except Exception:
        return False


def find_tradingview_exe_windows() -> Optional[Path]:
    local_app = os.environ.get("LOCALAPPDATA", "")
    candidates = [
        Path(local_app) / "TradingView" / "TradingView.exe",
        Path(local_app) / "Programs" / "TradingView" / "TradingView.exe",
        Path(r"C:\Program Files\TradingView\TradingView.exe"),
    ]
    for p in candidates:
        if p.exists():
            return p
    return None


def find_tradingview_aumid_windows() -> Optional[str]:
    ps = (
        "$apps = @(Get-StartApps *TradingView*); "
        "$pick = $apps | Where-Object { $_.AppID -like 'TradingView.Desktop*' } | Select-Object -First 1; "
        "if (-not $pick) { $pick = $apps | Where-Object { $_.AppID -notmatch '^(Chrome|MSEdge|Brave|Firefox|Opera)' } | Select-Object -First 1 }; "
        "if ($pick) { $pick.AppID }"
    )
    try:
        out = subprocess.run(
            ["powershell", "-NoProfile", "-Command", ps],
            capture_output=True,
            text=True,
            creationflags=0x08000000,
        )
        aumid = out.stdout.strip()
        return aumid or None
    except Exception:
        return None


def activate_msix_app_windows(aumid: str, args: str) -> None:
    class GUID(ctypes.Structure):
        _fields_ = [
            ("Data1", ctypes.c_uint32),
            ("Data2", ctypes.c_uint16),
            ("Data3", ctypes.c_uint16),
            ("Data4", ctypes.c_ubyte * 8),
        ]

    clsid = GUID(0x45BA127D, 0x10A8, 0x46EA, (ctypes.c_ubyte * 8)(0x8A, 0xB7, 0x56, 0xEA, 0x90, 0x78, 0x94, 0x3C))
    iid = GUID(0x2E941141, 0x7F97, 0x4756, (ctypes.c_ubyte * 8)(0xBA, 0x1D, 0x9D, 0xEC, 0xDE, 0x89, 0x4A, 0x3D))

    ole32 = ctypes.windll.ole32
    co_hr = ole32.CoInitializeEx(None, 0x2)
    mgr = ctypes.c_void_p()
    hr = ole32.CoCreateInstance(
        ctypes.byref(clsid), None, 0x5, ctypes.byref(iid), ctypes.byref(mgr)
    )
    if hr < 0 or not mgr.value:
        if co_hr >= 0:
            ole32.CoUninitialize()
        raise RuntimeError(f"CoCreateInstance failed: 0x{hr & 0xFFFFFFFF:08X}")

    try:
        vtbl = ctypes.cast(mgr, ctypes.POINTER(ctypes.POINTER(ctypes.c_void_p))).contents
        activate_fn = ctypes.WINFUNCTYPE(
            ctypes.c_int32, ctypes.c_void_p, ctypes.c_wchar_p, ctypes.c_wchar_p, ctypes.c_uint32, ctypes.POINTER(ctypes.c_uint32)
        )(vtbl[3])
        release_fn = ctypes.WINFUNCTYPE(ctypes.c_uint32, ctypes.c_void_p)(vtbl[2])
        pid = ctypes.c_uint32(0)
        act_hr = activate_fn(mgr, aumid, args, 0, ctypes.byref(pid))
        release_fn(mgr)
        if act_hr < 0:
            raise RuntimeError(f"ActivateApplication failed: 0x{act_hr & 0xFFFFFFFF:08X}")
    finally:
        if co_hr >= 0:
            ole32.CoUninitialize()


def launch_tradingview_debug(port: int, restart: bool = False) -> None:
    flag = f"--remote-debugging-port={port}"
    if sys.platform == "win32":
        if restart:
            subprocess.run(
                ["taskkill", "/IM", "TradingView.exe", "/F"],
                capture_output=True,
                creationflags=0x08000000,
            )
            for _ in range(30):
                if not is_tradingview_running_windows():
                    break
                time.sleep(0.1)
            time.sleep(0.25)

        exe = find_tradingview_exe_windows()
        if exe and "WindowsApps" not in str(exe):
            try:
                subprocess.Popen([str(exe), flag])
                log(f"Launched TradingView Desktop ({exe.name}) with CDP port {port}")
                return
            except Exception:
                pass

        aumid = find_tradingview_aumid_windows()
        if aumid:
            activate_msix_app_windows(aumid, flag)
            log(f"Launched TradingView Store (MSIX) with CDP port {port}")
            return

        if exe:
            subprocess.Popen([str(exe), flag])
            return

        raise RuntimeError("TradingView Desktop not found. Open TradingView or Chrome with --remote-debugging-port=9222.")
    elif sys.platform == "darwin":
        if restart:
            subprocess.run(["pkill", "-x", "TradingView"], capture_output=True)
            time.sleep(0.6)
        subprocess.Popen(["open", "-a", "TradingView", "--args", flag])
    else:
        if restart:
            subprocess.run(["pkill", "-f", "tradingview"], capture_output=True)
            time.sleep(0.6)
        subprocess.Popen(["tradingview", flag])


def is_tradingview_target(t: dict) -> bool:
    ttype = t.get("type", "")
    if ttype not in ("page", "webview"):
        return False
    url = t.get("url", "").lower()
    if not (url.startswith("http://") or url.startswith("https://")) or "splashdata" in url:
        return False
    title = t.get("title", "").lower()
    return "tradingview.com" in url or "tradingview" in title


async def attach_and_inject(target: dict, active_ids: set) -> None:
    tid = target["id"]
    ws_url = target.get("webSocketDebuggerUrl")
    if not ws_url:
        active_ids.discard(tid)
        return

    try:
        async with websockets.connect(ws_url, max_size=None) as ws:
            bootstrap = (
                f"window.__TVF_DISK_SEED__ = {read_seed_json()};\n"
                f"window.__TVF_ALERTS_SEED__ = {read_alerts_seed_json()};\n"
                f"{load_overlay_js()}"
            )
            cmds = [
                {"id": 1, "method": "Page.enable"},
                {"id": 2, "method": "Runtime.enable"},
                {"id": 3, "method": "Runtime.addBinding", "params": {"name": "tvfSaveBridge"}},
                {"id": 4, "method": "Runtime.addBinding", "params": {"name": "tvfLogBridge"}},
                {"id": 7, "method": "Runtime.addBinding", "params": {"name": "tvfAlertsSaveBridge"}},
                {"id": 8, "method": "Runtime.addBinding", "params": {"name": "tvfNotifyBridge"}},
                {"id": 5, "method": "Page.addScriptToEvaluateOnNewDocument", "params": {"source": bootstrap}},
                {"id": 6, "method": "Runtime.evaluate", "params": {"expression": bootstrap, "includeCommandLineAPI": False}},
            ]
            for cmd in cmds:
                await ws.send(json.dumps(cmd))

            log(f"Injected: {target.get('title', 'Chart')} ({target.get('url', '')})")

            async for raw in ws:
                try:
                    msg = json.loads(raw)
                except Exception:
                    continue
                if msg.get("method") == "Runtime.bindingCalled":
                    params = msg.get("params", {})
                    bname = params.get("name")
                    payload = params.get("payload", "")
                    if bname == "tvfSaveBridge" and isinstance(payload, str):
                        await write_drawings_atomic(payload)
                    elif bname == "tvfAlertsSaveBridge" and isinstance(payload, str):
                        await write_alerts_atomic(payload)
                    elif bname == "tvfNotifyBridge" and isinstance(payload, str):
                        try:
                            info = json.loads(payload)
                            show_desktop_popup(
                                info.get("title", "TradingViewFree Alert"),
                                info.get("message", payload),
                            )
                        except Exception:
                            show_desktop_popup("TradingViewFree Alert", payload)
                    elif bname == "tvfLogBridge" and isinstance(payload, str):
                        log(f"[Overlay] {payload}")
    except Exception as e:
        log(f"Detached ({target.get('title', tid)}): {e}")
    finally:
        active_ids.discard(tid)


async def watcher_loop() -> None:
    active_ids: set[str] = set()
    auto_restarted = False
    auto_launched = False
    had_connected = False
    disconnect_streak = 0

    log(f"TradingViewFree Python Bridge started (CDP port {CDP_PORT})")
    log(f"Drawings storage: {DRAWINGS_PATH}")

    while True:
        connected_now = False
        tv_running = is_tradingview_running_windows() if sys.platform == "win32" else False

        for port in (CDP_PORT, WEB_CDP_PORT):
            try:
                resp = requests.get(f"http://127.0.0.1:{port}/json", timeout=0.9)
                if resp.ok:
                    connected_now = True
                    had_connected = True
                    disconnect_streak = 0
                    if port == CDP_PORT:
                        auto_restarted = False
                        auto_launched = True
                    for t in resp.json():
                        tid = t.get("id")
                        if tid and is_tradingview_target(t) and tid not in active_ids:
                            active_ids.add(tid)
                            asyncio.create_task(attach_and_inject(t, active_ids))
            except Exception:
                pass

        if not connected_now:
            if had_connected and not tv_running and not active_ids:
                disconnect_streak += 1
                if disconnect_streak >= 2:
                    log("TradingView closed — exiting TradingViewFree.")
                    return
            else:
                disconnect_streak = 0

            if sys.platform == "win32" and tv_running and not auto_restarted:
                auto_restarted = True
                auto_launched = True
                log("TradingView running without debug port — restarting in Debug mode...")
                try:
                    launch_tradingview_debug(CDP_PORT, restart=True)
                except Exception as e:
                    log(f"Restart failed: {e}")
            elif not tv_running and not auto_launched:
                auto_launched = True
                try:
                    launch_tradingview_debug(CDP_PORT, restart=False)
                except Exception as e:
                    log(f"Waiting for TradingView/Chrome on port {CDP_PORT} ({e})")

        await asyncio.sleep(3 if connected_now else 4)


if __name__ == "__main__":
    try:
        asyncio.run(watcher_loop())
    except KeyboardInterrupt:
        log("Stopped.")
