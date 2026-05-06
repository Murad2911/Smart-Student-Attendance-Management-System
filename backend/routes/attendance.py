# ===================================================
# مسارات تسجيل الحضور (Attendance Routes)
# POST /attendance/check - التعرف على الوجه وتسجيل الحضور
# ===================================================

from flask import Blueprint, request, jsonify
from auth_utils import require_roles
from services.attendance_service import check_and_record_attendance, record_manual_attendance
from config import Config

# إنشاء Blueprint خاص بمسارات الحضور
attendance_bp = Blueprint('attendance', __name__)


def allowed_file(filename: str) -> bool:
    """
    التحقق من أن امتداد ملف الصورة مسموح به.

    :param filename: اسم الملف المرفوع
    :return: True إذا كان الامتداد مقبولاً
    """
    return (
        '.' in filename and
        filename.rsplit('.', 1)[1].lower() in Config.ALLOWED_EXTENSIONS
    )


@attendance_bp.route('/check', methods=['POST'])
@require_roles('admin', 'professor')
def check_attendance():
    """
    نقطة النهاية للتعرف على الوجوه وتسجيل الحضور تلقائياً.

    تستقبل صورة من الكاميرا الحية، تكتشف الوجوه فيها،
    تقارنها مع قاعدة البيانات، وتسجّل حضور الطلاب المتعرف عليهم.

    البيانات المطلوبة (multipart/form-data):
        - image: صورة من الكاميرا الحية (ملف، مطلوب)

    الاستجابات المحتملة:
        200 - تمت عملية المعالجة (سواء وُجد تطابق أم لا)
        400 - بيانات مفقودة أو ملف خاطئ
        404 - لا يوجد طلاب مسجلون في النظام
        422 - لم يتم اكتشاف وجه في الصورة
        500 - خطأ داخلي في الخادم
    """

    # ---- التحقق من وجود ملف الصورة في الطلب ----
    if 'image' not in request.files:
        return jsonify({
            'success': False,
            'message': 'يجب إرفاق صورة من الكاميرا (الحقل: image).'
        }), 400

    image_file = request.files['image']

    # التحقق من أن المستخدم اختار ملفاً فعلياً
    if image_file.filename == '':
        return jsonify({
            'success': False,
            'message': 'لم يتم اختيار ملف صورة.'
        }), 400

    # التحقق من نوع ملف الصورة
    if not allowed_file(image_file.filename):
        return jsonify({
            'success': False,
            'message': f'نوع الملف غير مدعوم. الأنواع المقبولة: {", ".join(Config.ALLOWED_EXTENSIONS)}'
        }), 400

    # ---- قراءة بيانات الصورة الخام ----
    image_bytes = image_file.read()

    if not image_bytes:
        return jsonify({
            'success': False,
            'message': 'ملف الصورة فارغ أو تالف.'
        }), 400

    # ---- استدعاء خدمة التعرف على الوجوه وتسجيل الحضور ----
    result = check_and_record_attendance(image_bytes)

    # تجهيز جسم الاستجابة
    response_body = {
        'success':            result['success'],
        'message':            result['message'],
        'faces_detected':     result.get('faces_detected', 0),
        'recognized_count':   result.get('recognized_count', 0),
        'unrecognized_count': result.get('unrecognized_count', 0),
        'recognized':         result.get('recognized', [])
    }

    return jsonify(response_body), result['status_code']


@attendance_bp.route('/manual', methods=['POST'])
@require_roles('admin', 'professor')
def manual_attendance():
    payload = request.get_json(silent=True) or {}
    university_id = str(payload.get('university_id', '')).strip()
    if not university_id:
        return jsonify({
            'success': False,
            'message': 'حقل university_id مطلوب لتسجيل الحضور اليدوي.'
        }), 400

    result = record_manual_attendance(university_id)
    return jsonify({
        'success': result['success'],
        'message': result['message'],
        'already_recorded': result.get('already_recorded', False),
        'attendance_id': result.get('attendance_id')
    }), result['status_code']
