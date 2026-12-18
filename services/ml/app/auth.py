"""Shared-key check. Only the Next.js server knows ML_SERVICE_KEY."""
import hmac
import os

from fastapi import Header, HTTPException


def require_service_key(x_service_key: str = Header(default="")) -> None:
    expected = os.environ.get("ML_SERVICE_KEY", "")
    if not expected:
        raise HTTPException(503, "ML_SERVICE_KEY is not configured")
    if not hmac.compare_digest(x_service_key.encode(), expected.encode()):
        raise HTTPException(401, "Invalid service key")
