

from database import get_db
from face_service import extract_all_face_encodings, find_best_match
from services.student_service import get_all_encodings, get_student_by_university_id
from flask import current_app
from datetime import datetime
from typing import Optional


def check_and_record_attendance(image_bytes: bytes) -> dict:
    """
    الدالة الرئيسية لتسجيل الحضور عبر التعرف على الوجوه.

    الخطوات:
    1. استخراج بصمات جميع الوجوه المكتشفة في الصورة
    2. جلب جميع البصمات المحفوظة من قاعدة البيانات
    3. مقارنة كل وجه مكتشف مع قاعدة البيانات
    4. تسجيل الحضور لكل وجه تم التعرف عليه

    :param image_bytes: بيانات صورة الكاميرا الحية الخام
    :return: قاموس بنتائج عملية تسجيل الحضور
    """

    # ---- الخطوة 1: استخراج بصمات كل الوجوه في الصورة ----
    encoding_result = extract_all_face_encodings(image_bytes)

    if not encoding_result['success']:
        return {
            'success': False,
            'message': encoding_result['error'],
            'recognized': [],
            'status_code': 422
        }

    detected_encodings = encoding_result['encodings']
    face_count         = encoding_result['face_count']

    # ---- الخطوة 2: جلب جميع بصمات الطلاب المسجلين ----
    stored_encodings = get_all_encodings()

    if not stored_encodings:
        return {
            'success': False,
            'message': 'لا يوجد طلاب مسجلون في قاعدة البيانات بعد.',
            'recognized': [],
            'status_code': 404
        }

    # ---- الخطوة 3: تحميل إعداد حد التشابه ----
    tolerance = current_app.config.get('FACE_RECOGNITION_TOLERANCE', 0.6)

    # ---- الخطوة 4: مقارنة كل وجه مكتشف ومحاولة التعرف عليه ----
    recognized_students = []
    unrecognized_count  = 0

    for unknown_encoding in detected_encodings:
        match_result = find_best_match(stored_encodings, unknown_encoding, tolerance)

        if match_result['found']:
            university_id = match_result['university_id']

            # ---- الخطوة 5: تسجيل الحضور في قاعدة البيانات ----
            attendance_record = _record_attendance(
                university_id,
                match_result['distance'],
                method='face_recognition'
            )

            # جلب بيانات الطالب المعروف عليه لإرفاقها مع الاستجابة
            student_info = get_student_by_university_id(university_id)

            recognized_students.append({
                'university_id': university_id,
                'name':          student_info.get('name', 'غير معروف') if student_info else 'غير معروف',
                'level':         student_info.get('level', '') if student_info else '',
                'distance':      round(match_result['distance'], 4),
                'already_recorded': attendance_record.get('already_recorded', False),
                'attendance_id': attendance_record.get('attendance_id')
            })
        else:
            unrecognized_count += 1

    # ---- تجهيز رسالة النتيجة النهائية ----
    if recognized_students:
        message = f'تم التعرف على {len(recognized_students)} من أصل {face_count} وجه/وجوه مكتشفة.'
    else:
        message = f'لم يتم التعرف على أي وجه من بين {face_count} وجه/وجوه مكتشفة.'

    return {
        'success': True,
        'message': message,
        'faces_detected': face_count,
        'recognized_count': len(recognized_students),
        'unrecognized_count': unrecognized_count,
        'recognized': recognized_students,
        'status_code': 200
    }


def record_manual_attendance(university_id: str) -> dict:
    """
    تسجيل حضور يدوي كخطة بديلة عند تعذر التعرف على الوجه.
    """
    student = get_student_by_university_id(university_id)
    if not student:
        return {
            'success': False,
            'message': f'لا يوجد طالب بالرقم الجامعي "{university_id}".',
            'status_code': 404
        }

    attendance_record = _record_attendance(
        university_id=university_id,
        distance=None,
        method='manual'
    )

    if attendance_record.get('already_recorded'):
        return {
            'success': True,
            'message': 'تم تسجيل الحضور مسبقاً لهذا الطالب اليوم.',
            'already_recorded': True,
            'attendance_id': attendance_record.get('attendance_id'),
            'status_code': 200
        }

    return {
        'success': True,
        'message': 'تم تسجيل الحضور يدوياً بنجاح.',
        'already_recorded': False,
        'attendance_id': attendance_record.get('attendance_id'),
        'status_code': 201
    }


def _record_attendance(university_id: str, distance: Optional[float], method: str) -> dict:
    """
    دالة داخلية لحفظ سجل الحضور في قاعدة البيانات.
    تتجنب تكرار تسجيل نفس الطالب في نفس اليوم.

    :param university_id: الرقم الجامعي للطالب
    :param distance: المسافة الإقليدية (دقة التطابق)
    :return: قاموس بنتيجة عملية الحفظ
    """
    db = get_db()
    now = datetime.utcnow()

    # تعريف بداية ونهاية اليوم الحالي بتوقيت UTC للتحقق من التكرار
    today_start = datetime(now.year, now.month, now.day, 0, 0, 0)
    today_end   = datetime(now.year, now.month, now.day, 23, 59, 59)

    # التحقق من وجود سجل حضور لهذا الطالب اليوم مسبقاً
    existing_record = db.attendance.find_one({
        'university_id': university_id,
        'timestamp':     {'$gte': today_start, '$lte': today_end}
    })

    if existing_record:
        # الطالب سجّل حضوره اليوم مسبقاً، لا حاجة للتسجيل مجدداً
        return {
            'already_recorded': True,
            'attendance_id':    str(existing_record['_id'])
        }

    # إنشاء سجل حضور جديد
    attendance_document = {
        'university_id': university_id,
        'timestamp':     now,
        'date':          now.strftime('%Y-%m-%d'),
        'time':          now.strftime('%H:%M:%S'),
        'method':        method
    }
    if distance is not None:
        attendance_document['match_distance'] = round(distance, 4)

    result = db.attendance.insert_one(attendance_document)

    return {
        'already_recorded': False,
        'attendance_id':    str(result.inserted_id)
    }
