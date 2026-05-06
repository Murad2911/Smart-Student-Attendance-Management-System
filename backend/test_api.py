import io
from datetime import datetime

import mongomock
import pytest
from werkzeug.security import generate_password_hash

import database
from app import create_app


@pytest.fixture
def test_db():
    mock_client = mongomock.MongoClient()
    db = mock_client["student_attendance_test_db"]

    # Keep indexes close to production behavior.
    db.students.create_index("university_id", unique=True)
    db.attendance.create_index("timestamp")
    db.attendance.create_index("university_id")
    db.users.create_index("username", unique=True)
    db.users.create_index("role")

    # Seed users for auth tests.
    db.users.insert_one(
        {
            "username": "admin",
            "password_hash": generate_password_hash("admin"),
            "name": "System Admin",
            "role": "admin",
            "is_active": True,
        }
    )
    db.users.insert_one(
        {
            "username": "prof1",
            "password_hash": generate_password_hash("prof123"),
            "name": "Professor One",
            "role": "professor",
            "is_active": True,
        }
    )

    database.db = db
    yield db
    database.db = None


@pytest.fixture
def client(monkeypatch, test_db):
    # Prevent real Mongo initialization from running in tests.
    monkeypatch.setattr("app.init_db", lambda _app: None)
    flask_app = create_app()
    flask_app.config["TESTING"] = True
    flask_app.config["SECRET_KEY"] = "test-secret-key-with-at-least-32-bytes"
    return flask_app.test_client()


def _login_and_get_token(client, username, password):
    response = client.post("/auth/login", json={"username": username, "password": password})
    assert response.status_code == 200
    return response.get_json()["data"]["token"]


def _auth_header(token):
    return {"Authorization": f"Bearer {token}"}


def test_admin_login_success(client):
    response = client.post("/auth/login", json={"username": "admin", "password": "admin"})
    body = response.get_json()

    assert response.status_code == 200
    assert body["success"] is True
    assert body["data"]["user"]["role"] == "admin"
    assert body["data"]["token"]


def test_professor_login_success(client):
    response = client.post("/auth/login", json={"username": "prof1", "password": "prof123"})
    body = response.get_json()

    assert response.status_code == 200
    assert body["success"] is True
    assert body["data"]["user"]["role"] == "professor"
    assert body["data"]["token"]


def test_student_registration_endpoint_with_mocked_service(client, monkeypatch):
    admin_token = _login_and_get_token(client, "admin", "admin")

    def fake_register_student(name, university_id, level, image_bytes):
        assert name == "John Doe"
        assert university_id == "20260001"
        assert level == "Level 3"
        assert image_bytes
        return {
            "success": True,
            "message": "Student registered successfully.",
            "student_id": "mock-student-id",
            "university_id": university_id,
            "status_code": 201,
        }

    monkeypatch.setattr("routes.students.register_student", fake_register_student)

    data = {
        "name": "John Doe",
        "university_id": "20260001",
        "level": "Level 3",
        "image": (io.BytesIO(b"fake-image-bytes"), "face.jpg"),
    }
    response = client.post(
        "/students/register",
        data=data,
        content_type="multipart/form-data",
        headers=_auth_header(admin_token),
    )
    body = response.get_json()

    assert response.status_code == 201
    assert body["success"] is True
    assert body["data"]["university_id"] == "20260001"


def test_attendance_recording_endpoint_with_mocked_service(client, monkeypatch):
    professor_token = _login_and_get_token(client, "prof1", "prof123")

    def fake_check_and_record_attendance(image_bytes):
        assert image_bytes
        return {
            "success": True,
            "message": "Attendance checked.",
            "faces_detected": 1,
            "recognized_count": 1,
            "unrecognized_count": 0,
            "recognized": [
                {
                    "university_id": "20260001",
                    "name": "John Doe",
                    "already_recorded": False,
                    "attendance_id": "mock-attendance-id",
                }
            ],
            "status_code": 200,
        }

    monkeypatch.setattr("routes.attendance.check_and_record_attendance", fake_check_and_record_attendance)

    response = client.post(
        "/attendance/check",
        data={"image": (io.BytesIO(b"frame-bytes"), "frame.jpg")},
        content_type="multipart/form-data",
        headers=_auth_header(professor_token),
    )
    body = response.get_json()

    assert response.status_code == 200
    assert body["success"] is True
    assert body["recognized_count"] == 1
    assert body["recognized"][0]["university_id"] == "20260001"


def test_report_generation_endpoints_use_test_database(client, test_db):
    admin_token = _login_and_get_token(client, "admin", "admin")

    test_db.students.insert_many(
        [
            {"name": "John Doe", "university_id": "20260001", "level": "Level 3", "is_active": True},
            {"name": "Jane Roe", "university_id": "20260002", "level": "Level 4", "is_active": True},
        ]
    )
    now = datetime.utcnow()
    today = now.strftime("%Y-%m-%d")
    test_db.attendance.insert_many(
        [
            {
                "university_id": "20260001",
                "timestamp": now,
                "date": today,
                "time": now.strftime("%H:%M:%S"),
                "method": "face_recognition",
                "match_distance": 0.31,
            },
            {
                "university_id": "20260002",
                "timestamp": now,
                "date": today,
                "time": now.strftime("%H:%M:%S"),
                "method": "manual",
            },
        ]
    )

    records_res = client.get("/reports/?page=1&per_page=20", headers=_auth_header(admin_token))
    records_body = records_res.get_json()
    assert records_res.status_code == 200
    assert records_body["success"] is True
    assert len(records_body["data"]) >= 2

    stats_res = client.get("/reports/stats", headers=_auth_header(admin_token))
    stats_body = stats_res.get_json()
    assert stats_res.status_code == 200
    assert stats_body["success"] is True
    assert stats_body["stats"]["total_students"] == 2
    assert stats_body["stats"]["total_attendance_records"] >= 2
