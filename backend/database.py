

from pymongo import MongoClient
from pymongo.errors import ConnectionFailure
from werkzeug.security import generate_password_hash
import sys

# كائن عالمي للوصول إلى قاعدة البيانات من أي مكان في التطبيق
db = None


def init_db(app):
    """
    تهيئة الاتصال بقاعدة البيانات MongoDB وربطه بتطبيق Flask.
    يُستدعى هذا الدالة مرة واحدة عند بدء تشغيل التطبيق.

    :param app: كائن تطبيق Flask
    """
    global db

    mongo_uri = app.config.get('MONGO_URI', 'mongodb://localhost:27017')
    db_name   = app.config.get('MONGO_DB_NAME', 'student_attendance_db')

    try:
        # إنشاء الاتصال بخادم MongoDB
        client = MongoClient(mongo_uri, serverSelectionTimeoutMS=5000)

        # اختبار الاتصال فعلياً
        client.admin.command('ping')

        # تخزين مرجع قاعدة البيانات في المتغير العالمي
        db = client[db_name]

        # إنشاء الفهارس (Indexes) لتحسين أداء الاستعلامات
        _create_indexes()
        _ensure_default_admin()

        print(f"✅ تم الاتصال بقاعدة البيانات '{db_name}' بنجاح.")

    except ConnectionFailure as e:
        # إذا فشل الاتصال نوقف التطبيق لأن قاعدة البيانات ضرورية
        print(f"❌ فشل الاتصال بـ MongoDB: {e}")
        sys.exit(1)


def _create_indexes():
    """
    إنشاء الفهارس الضرورية على مجموعات قاعدة البيانات
    لضمان سرعة الاستعلام وتفرد الرقم الجامعي.
    """
    
    db.students.create_index('university_id', unique=True)

    # فهرس على حقل التاريخ في سجلات الحضور لتسريع الاستعلامات الزمنية
    db.attendance.create_index('timestamp')

    # فهرس على الرقم الجامعي في سجلات الحضور
    db.attendance.create_index('university_id')

    # فهرس فريد على اسم المستخدم في مجموعة المستخدمين
    db.users.create_index('username', unique=True)
    db.users.create_index('role')

    print("✅ تم إنشاء فهارس قاعدة البيانات بنجاح.")


def _ensure_default_admin():
    """
    إنشاء مستخدم Admin افتراضي إذا لم يكن موجوداً.
    """
    admin = db.users.find_one({'username': 'admin'})
    if admin:
        return

    db.users.insert_one({
        'username': 'admin',
        'password_hash': generate_password_hash('admin'),
        'name': 'System Admin',
        'role': 'admin',
        'is_active': True
    })
    print("✅ تم إنشاء مستخدم Admin افتراضي (admin/admin).")


def get_db():
    """
    دالة مساعدة للحصول على مرجع قاعدة البيانات من أي مكان في التطبيق.

    :return: كائن قاعدة البيانات
    :raises RuntimeError: إذا لم يتم تهيئة قاعدة البيانات بعد
    """
    if db is None:
        raise RuntimeError("❌ لم يتم تهيئة قاعدة البيانات بعد. تأكد من استدعاء init_db() أولاً.")
    return db
