# ===================================================
# خدمة التقارير - دوال مساعدة لعمليات التقارير المعقدة
# ===================================================

from database import get_db
from datetime import datetime, timedelta


def get_attendance_summary_by_date_range(start_date: str, end_date: str) -> dict:
    """
    استخراج ملخص الحضور لفترة زمنية محددة.

    :param start_date: تاريخ البداية بصيغة YYYY-MM-DD
    :param end_date: تاريخ النهاية بصيغة YYYY-MM-DD
    :return: قاموس يحتوي ملخص الحضور للفترة المحددة
    """
    db = get_db()

    # استعلام تجميعي لحساب عدد الحضور لكل يوم في الفترة المحددة
    pipeline = [
        {
            '$match': {
                'date': {'$gte': start_date, '$lte': end_date}
            }
        },
        {
            '$group': {
                '_id': '$date',
                'total_present': {'$sum': 1},
                'students': {'$addToSet': '$university_id'}
            }
        },
        {
            '$sort': {'_id': 1}
        }
    ]

    results = list(db.attendance.aggregate(pipeline))

    # تنسيق النتائج
    daily_summary = []
    for day in results:
        daily_summary.append({
            'date': day['_id'],
            'total_present': day['total_present'],
            'unique_students': len(day['students'])
        })

    return {
        'start_date': start_date,
        'end_date': end_date,
        'days_count': len(daily_summary),
        'daily_summary': daily_summary
    }


def get_student_attendance_percentage(university_id: str, total_days: int = None) -> dict:
    """
    حساب نسبة حضور طالب معين.

    :param university_id: الرقم الجامعي للطالب
    :param total_days: إجمالي أيام الدراسة (اختياري، إذا لم يُحدد يتم حسابه تلقائياً)
    :return: قاموس بنسبة الحضور وتفاصيل إضافية
    """
    db = get_db()

    # عدد أيام حضور الطالب (أيام فريدة)
    days_present = len(db.attendance.distinct(
        'date',
        {'university_id': university_id}
    ))

    # إذا لم يُحدد إجمالي الأيام، نحسبه من أول تسجيل حضور في النظام
    if total_days is None:
        total_days = len(db.attendance.distinct('date'))

    # حساب النسبة
    percentage = round((days_present / total_days * 100), 2) if total_days > 0 else 0

    return {
        'university_id': university_id,
        'days_present': days_present,
        'total_days': total_days,
        'attendance_percentage': percentage
    }
