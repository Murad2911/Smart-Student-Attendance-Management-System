# ===================================================
# مسارات التقارير والإحصائيات (Reports Routes)
# GET /reports              - جميع سجلات الحضور
# GET /reports/student/<id> - حضور طالب معين
# GET /reports/today        - حضور اليوم
# GET /reports/stats        - إحصائيات عامة
# ===================================================

from flask import Blueprint, request, jsonify
from auth_utils import require_roles
from database import get_db
from datetime import datetime, timedelta
from bson import ObjectId

# إنشاء Blueprint خاص بمسارات التقارير
reports_bp = Blueprint('reports', __name__)


@reports_bp.route('/', methods=['GET'])
@require_roles('admin', 'professor')
def get_all_attendance():
    """
    استرجاع جميع سجلات الحضور مع دعم الفلترة والتصفح بالصفحات.

    معاملات الاستعلام الاختيارية (Query Parameters):
        - page      : رقم الصفحة (افتراضي: 1)
        - per_page  : عدد السجلات في الصفحة (افتراضي: 20، أقصى: 100)
        - date      : فلترة بتاريخ محدد بصيغة YYYY-MM-DD
        - university_id: فلترة برقم جامعي محدد

    :return: قائمة سجلات الحضور مع معلومات الصفحة
    """
    db = get_db()

    # ---- قراءة معاملات الاستعلام ----
    page          = max(1, int(request.args.get('page', 1)))
    per_page      = min(100, max(1, int(request.args.get('per_page', 20))))
    date_filter   = request.args.get('date', '').strip()
    uid_filter    = request.args.get('university_id', '').strip()

    # ---- بناء فلتر الاستعلام ----
    query_filter = {}

    if date_filter:
        # فلترة بتاريخ محدد
        query_filter['date'] = date_filter

    if uid_filter:
        # فلترة برقم جامعي محدد
        query_filter['university_id'] = uid_filter

    # ---- تنفيذ الاستعلام مع التصفح بالصفحات ----
    total_records = db.attendance.count_documents(query_filter)
    skip_count    = (page - 1) * per_page

    records_cursor = db.attendance.find(
        query_filter,
        {'_id': 1, 'university_id': 1, 'date': 1, 'time': 1,
         'timestamp': 1, 'match_distance': 1, 'method': 1}
    ).sort('timestamp', -1).skip(skip_count).limit(per_page)

    # ---- تحويل النتائج إلى قائمة JSON-قابلة ----
    records = []
    for record in records_cursor:
        record['_id']       = str(record['_id'])
        record['timestamp'] = record['timestamp'].isoformat() if 'timestamp' in record else None
        records.append(record)

    return jsonify({
        'success': True,
        'data': records,
        'pagination': {
            'page':          page,
            'per_page':      per_page,
            'total_records': total_records,
            'total_pages':   (total_records + per_page - 1) // per_page
        }
    }), 200


@reports_bp.route('/student/<university_id>', methods=['GET'])
@require_roles('admin')
def get_student_attendance(university_id: str):
    """
    استرجاع سجل حضور طالب معين بالكامل.

    :param university_id: الرقم الجامعي للطالب
    :return: قائمة بجميع سجلات حضور هذا الطالب مع إجمالي عدد الأيام
    """
    db = get_db()

    # التحقق من أن الطالب موجود في قاعدة البيانات
    student = db.students.find_one(
        {'university_id': university_id},
        {'name': 1, 'level': 1, 'university_id': 1, '_id': 0}
    )

    if not student:
        return jsonify({
            'success': False,
            'message': f'لا يوجد طالب بالرقم الجامعي "{university_id}" في النظام.'
        }), 404

    # استرجاع جميع سجلات حضور الطالب مرتبة من الأحدث للأقدم
    records_cursor = db.attendance.find(
        {'university_id': university_id},
        {'_id': 1, 'date': 1, 'time': 1, 'timestamp': 1, 'match_distance': 1}
    ).sort('timestamp', -1)

    records = []
    for record in records_cursor:
        record['_id']       = str(record['_id'])
        record['timestamp'] = record['timestamp'].isoformat() if 'timestamp' in record else None
        records.append(record)

    return jsonify({
        'success': True,
        'student': student,
        'total_days_present': len(records),
        'attendance_records': records
    }), 200


@reports_bp.route('/today', methods=['GET'])
@require_roles('admin', 'professor')
def get_today_attendance():
    """
    استرجاع قائمة الطلاب الذين سجّلوا حضورهم اليوم.

    :return: قائمة بسجلات حضور اليوم الحالي
    """
    db = get_db()

    # تحديد تاريخ اليوم بصيغة YYYY-MM-DD
    today_date = datetime.utcnow().strftime('%Y-%m-%d')

    records_cursor = db.attendance.find(
        {'date': today_date},
        {'_id': 1, 'university_id': 1, 'time': 1, 'match_distance': 1}
    ).sort('timestamp', 1)

    records = []
    for record in records_cursor:
        record['_id'] = str(record['_id'])

        # إضافة اسم الطالب لكل سجل من مجموعة الطلاب
        student = db.students.find_one(
            {'university_id': record['university_id']},
            {'name': 1, 'level': 1, '_id': 0}
        )
        record['name']  = student.get('name', 'غير معروف') if student else 'غير معروف'
        record['level'] = student.get('level', '') if student else ''

        records.append(record)

    return jsonify({
        'success': True,
        'date':             today_date,
        'total_present':    len(records),
        'attendance_today': records
    }), 200


@reports_bp.route('/stats', methods=['GET'])
@require_roles('admin')
def get_statistics():
    """
    استرجاع إحصائيات عامة عن النظام.

    :return: قاموس بالإحصائيات الشاملة
    """
    db = get_db()

    today_date    = datetime.utcnow().strftime('%Y-%m-%d')
    week_ago_date = (datetime.utcnow() - timedelta(days=7)).strftime('%Y-%m-%d')

    # إجمالي عدد الطلاب المسجلين
    total_students = db.students.count_documents({'is_active': True})

    # عدد الحاضرين اليوم
    today_present = db.attendance.count_documents({'date': today_date})

    # عدد الحاضرين خلال آخر 7 أيام (سجلات فريدة)
    week_records = db.attendance.distinct(
        'university_id',
        {'date': {'$gte': week_ago_date}}
    )

    # إجمالي سجلات الحضور في النظام
    total_attendance_records = db.attendance.count_documents({})

    # أكثر الطلاب حضوراً (أعلى 5)
    top_students_pipeline = [
        {'$group': {'_id': '$university_id', 'count': {'$sum': 1}}},
        {'$sort': {'count': -1}},
        {'$limit': 5}
    ]
    top_students_raw = list(db.attendance.aggregate(top_students_pipeline))

    # إضافة أسماء الطلاب الأكثر حضوراً
    top_students = []
    for item in top_students_raw:
        student = db.students.find_one(
            {'university_id': item['_id']},
            {'name': 1, '_id': 0}
        )
        top_students.append({
            'university_id':  item['_id'],
            'name':           student.get('name', 'غير معروف') if student else 'غير معروف',
            'days_present':   item['count']
        })

    return jsonify({
        'success': True,
        'stats': {
            'total_students':          total_students,
            'present_today':           today_present,
            'absent_today':            total_students - today_present,
            'attendance_rate_today':   round((today_present / total_students * 100), 2) if total_students > 0 else 0,
            'unique_present_last_7_days': len(week_records),
            'total_attendance_records':   total_attendance_records,
            'top_students_by_attendance': top_students,
            'report_generated_at':     datetime.utcnow().isoformat()
        }
    }), 200
