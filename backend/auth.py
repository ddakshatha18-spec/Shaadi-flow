import os
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError
import httpx
from functools import lru_cache
from dotenv import load_dotenv

load_dotenv()

security = HTTPBearer(auto_error=True)

# Cognito settings (from Person 4)
COGNITO_REGION = os.getenv("COGNITO_REGION", "ap-southeast-2")
COGNITO_USER_POOL_ID = os.getenv("COGNITO_USER_POOL_ID", "ap-southeast-2_kPJba2bZP")
COGNITO_APP_CLIENT_ID = os.getenv("COGNITO_APP_CLIENT_ID", "2brfubcgbpisna7l2i8iou6msp")
COGNITO_ISSUER = os.getenv(
    "COGNITO_ISSUER",
    f"https://cognito-idp.{COGNITO_REGION}.amazonaws.com/{COGNITO_USER_POOL_ID}"
)

JWKS_URL = f"{COGNITO_ISSUER}/.well-known/jwks.json"


@lru_cache()
def get_jwks():
    """Fetch and cache Cognito public keys"""
    try:
        response = httpx.get(JWKS_URL, timeout=10.0)
        response.raise_for_status()
        return response.json()["keys"]
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to fetch Cognito JWKS: {str(e)}"
        )


def verify_cognito_token(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    """
    Verifies the Cognito access_token.
    Frontend should send: Authorization: Bearer <access_token>
    """
    token = credentials.credentials

    try:
        # Get the key id from token header
        unverified_header = jwt.get_unverified_header(token)
        kid = unverified_header.get("kid")

        if not kid:
            raise HTTPException(status_code=401, detail="Token missing kid")

        # Find matching public key
        jwks = get_jwks()
        key = next((k for k in jwks if k["kid"] == kid), None)

        if not key:
            raise HTTPException(status_code=401, detail="Matching public key not found")

        # Build key dict for python-jose
        public_key = {
            "kty": key["kty"],
            "kid": key["kid"],
            "use": key.get("use", "sig"),
            "n": key["n"],
            "e": key["e"],
        }

        # Verify signature, expiration, and issuer.
        # Cognito access tokens carry `client_id` + `token_use: "access"` (not `aud`).
        payload = jwt.decode(
            token,
            public_key,
            algorithms=["RS256"],
            issuer=COGNITO_ISSUER,
            options={
                "verify_at_hash": False,
                "verify_aud": False,
            }
        )

        if payload.get("token_use") != "access":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token_use; expected Cognito access token",
                headers={"WWW-Authenticate": "Bearer"},
            )

        if payload.get("client_id") != COGNITO_APP_CLIENT_ID:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token client_id does not match configured app client",
                headers={"WWW-Authenticate": "Bearer"},
            )

        return payload  # contains sub, client_id, token_use, etc.

    except JWTError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired token: {str(e)}",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=401,
            detail=f"Token verification failed: {str(e)}"
        )