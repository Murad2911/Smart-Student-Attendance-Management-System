from datetime import datetime, timedelta, timezone
from functools import wraps

import jwt
from flask import current_app, g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

from database import get_db


def hash_password(password: str) -> str:
    return generate_password_hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    return check_password_hash(password_hash, password)


def create_access_token(user: dict) -> str:
    secret = current_app.config["SECRET_KEY"]
    expires_at = datetime.now(timezone.utc) + timedelta(hours=12)
    payload = {
        "sub": str(user["_id"]),
        "username": user["username"],
        "role": user["role"],
        "exp": expires_at,
    }
    return jwt.encode(payload, secret, algorithm="HS256")


def decode_token(token: str):
    secret = current_app.config["SECRET_KEY"]
    return jwt.decode(token, secret, algorithms=["HS256"])


def require_auth(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return jsonify({"success": False, "message": "Unauthorized"}), 401

        token = auth_header.split(" ", 1)[1].strip()
        if not token:
            return jsonify({"success": False, "message": "Unauthorized"}), 401

        try:
            payload = decode_token(token)
            db = get_db()
            user = db.users.find_one(
                {"username": payload.get("username"), "is_active": True},
                {"password_hash": 0},
            )
            if not user:
                return jsonify({"success": False, "message": "Unauthorized"}), 401

            g.current_user = {
                "id": str(user["_id"]),
                "username": user["username"],
                "role": user["role"],
            }
        except jwt.ExpiredSignatureError:
            return jsonify({"success": False, "message": "Session expired"}), 401
        except jwt.InvalidTokenError:
            return jsonify({"success": False, "message": "Invalid token"}), 401

        return fn(*args, **kwargs)

    return wrapper


def require_roles(*allowed_roles):
    def decorator(fn):
        @wraps(fn)
        @require_auth
        def wrapper(*args, **kwargs):
            current_user = getattr(g, "current_user", None)
            if not current_user or current_user.get("role") not in allowed_roles:
                return jsonify({"success": False, "message": "Forbidden"}), 403
            return fn(*args, **kwargs)

        return wrapper

    return decorator
