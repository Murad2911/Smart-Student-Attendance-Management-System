

import os

class Config:
    """
    فئة الإعدادات الرئيسية للتطبيق.
    تحتوي على كل المتغيرات الضرورية لتشغيل التطبيق.
    """

    # ---- إعدادات Flask ----
    SECRET_KEY = os.environ.get('SECRET_KEY', 'مفتاح-سري-للتطبيق-غيره-في-الإنتاج')
    DEBUG = os.environ.get('DEBUG', 'True').lower() == 'true'

    # ---- إعدادات MongoDB ----
    # رابط الاتصال بقاعدة البيانات المحلية
    MONGO_URI = os.environ.get('MONGO_URI', 'mongodb://localhost:27017')

    # اسم قاعدة البيانات
    MONGO_DB_NAME = os.environ.get('MONGO_DB_NAME', 'student_attendance_db')

    # ---- إعدادات التعرف على الوجوه ----
    # الحد الأقصى لنسبة التشابه لاعتبار الوجه مطابقاً
    # القيمة الافتراضية 0.6 (كلما كانت أصغر كلما كان أكثر دقة)
    FACE_RECOGNITION_TOLERANCE = float(os.environ.get('FACE_RECOGNITION_TOLERANCE', '0.6'))

    # ---- إعدادات رفع الملفات ----
    # الأنواع المسموح بها من ملفات الصور
    ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'}

    # الحجم الأقصى للصورة المرفوعة (16 ميغابايت)
    MAX_CONTENT_LENGTH = 16 * 1024 * 1024


class DevelopmentConfig(Config):
    """إعدادات بيئة التطوير."""
    DEBUG = True


class ProductionConfig(Config):
    """إعدادات بيئة الإنتاج."""
    DEBUG = False
