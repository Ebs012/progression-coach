#!/usr/bin/env python3
"""Make a printable QR code for your app link (works offline, nothing is uploaded).

One-time setup (keeps the library out of your project folder):
    python3 -m venv ~/.qrenv && ~/.qrenv/bin/pip install segno

Usage:
    ~/.qrenv/bin/python tools/make_qr.py https://YOUR-SITE.netlify.app
Creates marketing/qr-code.png (for phones/social posts) and marketing/qr-code.svg (for printing at any size).
"""
import sys
from pathlib import Path
from urllib.parse import urlparse

try:
    import segno
except ImportError:
    sys.exit("Missing library. Run:  python3 -m venv ~/.qrenv && ~/.qrenv/bin/pip install segno")

if len(sys.argv) != 2:
    sys.exit(__doc__)

url = sys.argv[1].strip()
p = urlparse(url)
if p.scheme != "https" or not p.netloc:
    sys.exit("Please give the full link starting with https:// (the app needs HTTPS to install).")

# Error correction 'H' lets the code still scan if a flyer gets creased or scuffed.
qr = segno.make(url, error="h", boost_error=False)
marketing_dir = Path(__file__).resolve().parent.parent / "marketing"
qr.save(str(marketing_dir / "qr-code.png"), scale=20, border=4)          # about 1000 px: sharp when printed
qr.save(str(marketing_dir / "qr-code.svg"), scale=20, border=4, xmldecl=False)
print("Created marketing/qr-code.png and marketing/qr-code.svg for:", url)
print("Now scan marketing/qr-code.png with your phone camera BEFORE printing anything.")
