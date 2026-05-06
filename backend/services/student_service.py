

from database import get_db
from face_service import extract_face_encoding
from flask import current_app
from pymongo.errors import DuplicateKeyError
from datetime import datetime


def register_student(name: str, university_id: str, level: str, image_bytes: bytes) -> dict:
    """
    تسجيل طالب جديد في قاعدة البيانات مع استخراج بصمته الرقمية.

    الخطوات:
    1. التحقق من صحة البيانات المدخلة
    2. استخراج البصمة الرقمية من الصورة
    3. التحقق من عدم وجود الطالب مسبقاً
    4. حفظ البيانات في قاعدة البيانات

    :param name: اسم الطالب الكامل
    :param university_id: الرقم الجامعي الفريد
    :param level: المستوى الدراسي
    :param image_bytes: بيانات صورة الوجه الخام
    :return: قاموس بنتيجة العملية
    """

    # ---- الخطوة 1: استخراج البصمة الرقمية من الصورة ----
    tolerance = current_app.config.get('FACE_RECOGNITION_TOLERANCE', 0.6)
    encoding_result = extract_face_encoding(image_bytes)

    # إذا فشل استخراج البصمة أعد رسالة الخطأ المناسبة
    if not encoding_result['success']:
        return {
            'success': False,
            'message': encoding_result['error'],
            'status_code': 422  # Unprocessable Entity
        }

    # ---- الخطوة 2: تجهيز وثيقة الطالب للحفظ في MongoDB ----
    student_document = {
        'name':          name.strip(),
        'university_id': university_id.strip(),
        'level':         level.strip(),
        'encoding':      encoding_result['encoding'],  # ناقل 128 بُعد
        'registered_at': datetime.utcnow(),
        'is_active':     True
    }

    # ---- الخطوة 3: حفظ الوثيقة في قاعدة البيانات ----
    db = get_db()

    try:
        result = db.students.insert_one(student_document)

        return {
            'success': True,
            'message': f'تم تسجيل الطالب "{name}" بنجاح.',
            'student_id': str(result.inserted_id),
            'university_id': university_id,
            'status_code': 201  # Created
        }

    except DuplicateKeyError:
        # الرقم الجامعي موجود مسبقاً في قاعدة البيانات
        return {
            'success': False,
            'message': f'الرقم الجامعي "{university_id}" مسجل مسبقاً في النظام.',
            'status_code': 409  # Conflict
        }

    except Exception as e:
        return {
            'success': False,
            'message': f'حدث خطأ أثناء حفظ بيانات الطالب: {str(e)}',
            'status_code': 500  # Internal Server Error
        }


def get_student_by_university_id(university_id: str) -> dict | None:
    """
    البحث عن طالب بواسطة رقمه الجامعي.

    :param university_id: الرقم الجامعي للطالب
    :return: بيانات الطالب أو None إذا لم يُوجد
    """
    db = get_db()
    student = db.students.find_one(
        {'university_id': university_id},
        # استبعاد البصمة الرقمية من النتيجة لعدم الحاجة لعرضها
        {'encoding': 0}
    )

    if student:
        # تحويل ObjectId إلى نص لأن JSON لا يدعم ObjectId
        student['_id'] = str(student['_id'])
    return student


def get_all_encodings() -> list:
    """
    استرجاع جميع البصمات الرقمية للطلاب المسجلين من قاعدة البيانات.
    تُستخدم هذه الدالة لعملية مقارنة الوجوه أثناء تسجيل الحضور.

    :return: قائمة من القواميس {'university_id': ..., 'encoding': [...], 'name': ...}
    """
    db = get_db()

    # استرجاع الرقم الجامعي والاسم والبصمة فقط لتقليل حجم البيانات المنقولة
    students_cursor = db.students.find(
        {'is_active': True},
        {'university_id': 1, 'encoding': 1, 'name': 1, '_id': 0}
    )

    encodings = list(students_cursor)
    return encodings
