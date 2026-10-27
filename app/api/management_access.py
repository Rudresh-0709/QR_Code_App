"""Management access for the application's existing single-operator deployment.

No user/login/tenant mechanism exists in the baseline. Loopback management is local-only;
remote management requires an explicitly configured token. Public scan routes do not use this dependency.
"""
import hmac
import ipaddress
import os
from urllib.parse import urlsplit
from fastapi import HTTPException, Request, Response


def management_owner(request: Request, response: Response = None) -> str:
    if response is not None: response.headers['Cache-Control'] = 'private, no-store'
    configured = os.getenv('QRSTUDIO_MANAGEMENT_TOKEN', '')
    supplied = request.headers.get('authorization', '')
    if configured:
        if not hmac.compare_digest(supplied, 'Bearer ' + configured):
            raise HTTPException(401, 'Management authentication required.')
        return 'local-operator'
    try:
        local = ipaddress.ip_address(request.client.host).is_loopback if request.client else False
    except ValueError:
        local = False
    local_hosts = {'localhost', '127.0.0.1', '::1'}
    origin = request.headers.get('origin')
    forwarded = any(request.headers.get(name) for name in ('forwarded', 'x-forwarded-for', 'x-real-ip', 'cf-connecting-ip'))
    if not local or forwarded or request.url.hostname not in local_hosts:
        raise HTTPException(403, 'Remote/private management requires QRSTUDIO_MANAGEMENT_TOKEN.')
    if origin and urlsplit(origin).hostname not in local_hosts:
        raise HTTPException(403, 'Untrusted management origin.')
    return 'local-operator'
