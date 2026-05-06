# ===================================================
# مسارات إدارة الطلاب (Students Routes)
# POST /students/register - تسجيل طالب جديد
# ===================================================

from flask import Blueprint, request, jsonify
from auth_utils import require_roles
from services.student_service import register_student
from config import Config

# إنشاء Blueprint خاص بمسارات الطلاب
students_bp = Blueprint('students', __name__)


def allowed_file(filename: str) -> bool:
    """
    التحقق من أن امتداد الملف المرفوع مسموح به.

    :param filename: اسم الملف المرفوع
    :return: True إذا كان الامتداد مقبولاً
    """
    return (
        '.' in filename and
        filename.rsplit('.', 1)[1].lower() in Config.ALLOWED_EXTENSIONS
    )


@students_bp.route('/register', methods=['POST'])
@require_roles('admin')
def register():
    """
    نقطة النهاية لتسجيل طالب جديد في النظام.

    البيانات المطلوبة (multipart/form-data):
        - name         : اسم الطالب الكامل (نص، مطلوب)
        - university_id: الرقم الجامعي الفريد (نص، مطلوب)
        - level        : المستوى الدراسي (نص، مطلوب)
        - image        : صورة وجه الطالب (ملف، مطلوب)

    الاستجابات المحتملة:
        201 - تم التسجيل بنجاح
        400 - بيانات مفقودة أو خاطئة
        409 - الرقم الجامعي مسجل مسبقاً
        422 - لم يتم اكتشاف وجه في الصورة
        500 - خطأ داخلي في الخادم
    """

    # ---- التحقق من وجود بيانات النموذج ----
    name          = request.form.get('name', '').strip()
    university_id = request.form.get('university_id', '').strip()
    level         = request.form.get('level', '').strip()

    # التحقق من أن جميع الحقول النصية موجودة وغير فارغة
    missing_fields = []
    if not name:
        missing_fields.append('name (الاسم)')
    if not university_id:
        missing_fields.append('university_id (الرقم الجامعي)')
    if not level:
        missing_fields.append('level (المستوى)')

    if missing_fields:
        return jsonify({
            'success': False,
            'message': f'الحقول التالية مطلوبة: {", ".join(missing_fields)}'
        }), 400

    # ---- التحقق من وجود ملف الصورة ----
    if 'image' not in request.files:
        return jsonify({
            'success': False,
            'message': 'يجب إرفاق صورة وجه الطالب (الحقل: image).'
        }), 400

    image_file = request.files['image']

    # التحقق من أن المستخدم اختار ملفاً فعلياً وليس فارغاً
    if image_file.filename == '':
        return jsonify({
            'success': False,
            'message': 'لم يتم اختيار ملف صورة.'
        }), 400

    # التحقق من نوع الملف المرفوع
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

    # ---- استدعاء خدمة تسجيل الطالب ----
    result = register_student(name, university_id, level, image_bytes)

    # إرجاع الاستجابة المناسبة بناءً على نتيجة الخدمة
    response_body = {
        'success':       result['success'],
        'message':       result['message'],
    }

    # إضافة بيانات الطالب للاستجابة في حالة النجاح
    if result['success']:
        response_body['data'] = {
            'student_id':    result.get('student_id'),
            'university_id': result.get('university_id'),
            'name':          name,
            'level':         level
        }

    return jsonify(response_body), result['status_code']
