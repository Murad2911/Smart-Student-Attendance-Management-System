# ===================================================
# نقطة الدخول الرئيسية لتطبيق Flask
# نظام إدارة حضور الطلاب الذكي
# ===================================================

from flask import Flask
from flask_cors import CORS
from config import Config
from database import init_db
from routes.auth import auth_bp
from routes.students import students_bp
from routes.attendance import attendance_bp
from routes.reports import reports_bp

def create_app():
    """
    دالة مصنع لإنشاء تطبيق Flask وتهيئة جميع المكونات.
    """
    app = Flask(__name__)

    # تحميل الإعدادات من ملف الإعدادات
    app.config.from_object(Config)

    # تهيئة الاتصال بقاعدة البيانات MongoDB
    init_db(app)

    # تفعيل CORS للسماح لواجهة React (Vite) بالاتصال
    CORS(
        app,
        resources={r"/*": {"origins": ["http://localhost:5173", "http://127.0.0.1:5173"]}},
        supports_credentials=True,
        allow_headers=["Content-Type", "Authorization"]
    )

    # تسجيل مخططات (Blueprints) المسارات
    app.register_blueprint(auth_bp, url_prefix='/auth')
    app.register_blueprint(students_bp, url_prefix='/students')
    app.register_blueprint(attendance_bp, url_prefix='/attendance')
    app.register_blueprint(reports_bp, url_prefix='/reports')

    # مسار للتحقق من أن الخادم يعمل
    @app.route('/')
    def index():
        return {
            "message": "مرحباً بك في نظام إدارة حضور الطلاب الذكي",
            "status": "يعمل بنجاح ✅",
            "endpoints": {
                "تسجيل طالب": "POST /students/register",
                "تسجيل الحضور": "POST /attendance/check",
                "استخراج التقارير": "GET /reports"
            }
        }

    return app


if __name__ == '__main__':
    app = create_app()
    # تشغيل الخادم في وضع التطوير مع إعادة التحميل التلقائي
    app.run(debug=True, host='0.0.0.0', port=5000)
