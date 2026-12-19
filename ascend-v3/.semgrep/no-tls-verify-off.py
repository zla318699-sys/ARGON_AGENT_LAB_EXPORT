# Fixture for no-tls-verify-off: TLS verification is never turned off.
import os
import ssl

import httpx
import requests
import urllib3

# ruleid: no-tls-verify-off
requests.get("https://example.invalid", verify=False)
# ruleid: no-tls-verify-off
httpx.Client(verify=False)
# ruleid: no-tls-verify-off
context = ssl._create_unverified_context()
ctx = ssl.create_default_context()
# ruleid: no-tls-verify-off
ctx.check_hostname = False
# ruleid: no-tls-verify-off
ctx.verify_mode = ssl.CERT_NONE
# ruleid: no-tls-verify-off
urllib3.disable_warnings()
# ruleid: no-tls-verify-off
os.environ["PYTHONHTTPSVERIFY"] = "0"
# ok: no-tls-verify-off
requests.get("https://example.invalid", timeout=10)
# ok: no-tls-verify-off
httpx.Client(verify="/etc/ssl/certs/ca-certificates.crt")
