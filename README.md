# 🎓 Smart Student Attendance Management System

An intelligent, AI-driven attendance management backend and frontend system that leverages **Facial Recognition** technology to automate student tracking and reporting.

---

## 🌟 Key Features

- **Facial Biometric Registration**: Securely register students by converting face images into 128-d numerical embeddings.
- **Real-time Recognition**: Automated attendance marking through live camera captures.
- **Privacy-First**: No raw images are stored; only numerical face encodings are saved in the database.
- **Dynamic Reporting**: Generate attendance reports for individuals, daily summaries, and overall statistics.
- **Pagination & Filtering**: Efficiently browse records with advanced API filtering (Date, ID, etc.).

---

## 🛠️ Tech Stack

| Component      | Technology                    |
| :------------- | :---------------------------- |
| **Backend**    | Python (Flask)                |
| **Frontend**   | React.js                      |
| **Database**   | MongoDB                       |
| **AI/ML**      | face_recognition, dlib, NumPy |
| **Processing** | Pillow (PIL)                  |

---

## 🏗️ Project Structure

```text
Smart-Attendance-System/
├── backend/                # Flask API
│   ├── routes/             # API Endpoints (Students, Attendance, Reports)
│   ├── services/           # Business Logic
│   ├── face_service.py     # AI Face Logic
│   ├── database.py         # MongoDB Configuration
│   ├── app.py              # Entry Point
│   └── requirements.txt
└── frontend/               # React Application
    ├── src/
    ├── public/
    └── package.json

🚀 Getting Started
Prerequisites
Python 3.9+

Node.js & npm

MongoDB (Running locally on mongodb://localhost:27017)

CMake & dlib (Required for the face_recognition library)

1. Backend Setup
cd backend
python -m venv venv
# Activate virtual environment
# Windows: venv\Scripts\activate | macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
python app.py

Server runs at: http://localhost:5000

2. Frontend Setup
cd frontend
npm install
npm start
App runs at: http://localhost:3000

📡 API Reference
Student Registration
POST /students/register

Payload: multipart/form-data (name, university_id, level, image)

Attendance Check
POST /attendance/check

Payload: multipart/form-data (image)

Reports
GET /reports - Fetch all records (Supports pagination: ?page=1&per_page=20)

GET /reports/today - Today's attendance.

GET /reports/student/<university_id> - Specific student history.

🔒 Security & Privacy
No Image Storage: The system only stores the 128-bit vector representation of a face.

Duplicate Prevention: Prevents double-marking attendance for the same student within the same day.

Validation: Strict file-type checking and unique University ID constraints.
```
