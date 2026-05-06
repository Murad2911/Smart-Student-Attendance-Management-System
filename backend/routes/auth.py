from flask import Blueprint, jsonify, request

from auth_utils import create_access_token, hash_password, require_roles, verify_password
from database import get_db

auth_bp = Blueprint("auth", __name__)
VALID_ROLES = {"admin", "professor"}


@auth_bp.route("/register", methods=["POST"])
@require_roles("admin")
def register():
    db = get_db()
    payload = request.get_json(silent=True) or {}

    username = str(payload.get("username", "")).strip().lower()
    password = str(payload.get("password", "")).strip()
    role = str(payload.get("role", "professor")).strip().lower()
    name = str(payload.get("name", "")).strip()

    if not username or not password:
        return jsonify({"success": False, "message": "Username and password are required."}), 400
    if role not in VALID_ROLES:
        return jsonify({"success": False, "message": "Role must be admin or professor."}), 400
    if role == "professor" and not name:
        return jsonify({"success": False, "message": "Name is required for professor accounts."}), 400

    exists = db.users.find_one({"username": username})
    if exists:
        return jsonify({"success": False, "message": "Username already exists."}), 409

    user_doc = {
        "username": username,
        "password_hash": hash_password(password),
        "role": role,
        "name": name if name else username,
        "is_active": True,
    }
    result = db.users.insert_one(user_doc)

    return jsonify(
        {
            "success": True,
            "message": "User registered successfully.",
            "data": {"id": str(result.inserted_id), "username": username, "name": user_doc["name"], "role": role},
        }
    ), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    db = get_db()
    payload = request.get_json(silent=True) or {}
    username = str(payload.get("username", "")).strip().lower()
    password = str(payload.get("password", "")).strip()

    if not username or not password:
        return jsonify({"success": False, "message": "Username and password are required."}), 400

    user = db.users.find_one({"username": username, "is_active": True})
    if not user or not verify_password(user.get("password_hash", ""), password):
        return jsonify({"success": False, "message": "Invalid credentials."}), 401

    token = create_access_token(user)
    return jsonify(
        {
            "success": True,
            "message": "Login successful.",
            "data": {
                "token": token,
                "user": {
                    "id": str(user["_id"]),
                    "username": user["username"],
                    "name": user.get("name", user["username"]),
                    "role": user["role"]
                },
            },
        }
    ), 200
