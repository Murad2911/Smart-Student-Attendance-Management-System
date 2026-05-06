# ===================================================
# خدمة التعرف على الوجوه - المنطق الأساسي
# يستخدم مكتبة face_recognition لاستخراج ومقارنة
# البصمات الرقمية (Encodings) للوجوه
# ===================================================

import face_recognition
import numpy as np
from io import BytesIO
from PIL import Image


def load_image_from_bytes(image_bytes: bytes) -> np.ndarray:
    """
    تحويل بيانات الصورة الخام (bytes) إلى مصفوفة NumPy
    تصلح للمعالجة بمكتبة face_recognition.

    :param image_bytes: بيانات الصورة الخام
    :return: مصفوفة NumPy تمثل الصورة بصيغة RGB
    """
    # قراءة الصورة باستخدام Pillow وتحويلها إلى RGB لضمان التوافق
    image_pil = Image.open(BytesIO(image_bytes)).convert('RGB')

    # تحويل الصورة إلى مصفوفة NumPy التي تقبلها face_recognition
    image_array = np.array(image_pil)

    return image_array


def extract_face_encoding(image_bytes: bytes) -> dict:
    """
    استخراج البصمة الرقمية (128-d vector encoding) لوجه واحد من الصورة.
    هذه الدالة مخصصة لتسجيل الطلاب حيث يكون وجه واحد فقط في الصورة.

    :param image_bytes: بيانات الصورة الخام
    :return: قاموس يحتوي على:
             - 'success': True إذا نجح الاستخراج
             - 'encoding': قائمة 128 قيمة تمثل البصمة الرقمية
             - 'error': رسالة الخطأ في حالة الفشل
    """
    try:
        # تحميل الصورة وتحويلها إلى مصفوفة
        image_array = load_image_from_bytes(image_bytes)

        # اكتشاف مواقع الوجوه في الصورة
        face_locations = face_recognition.face_locations(image_array)

        # التحقق من وجود وجه على الأقل في الصورة
        if len(face_locations) == 0:
            return {
                'success': False,
                'encoding': None,
                'error': 'لم يتم اكتشاف أي وجه في الصورة المرفوعة. يرجى رفع صورة واضحة.'
            }

        # التحقق من عدم وجود أكثر من وجه واحد عند تسجيل الطالب
        if len(face_locations) > 1:
            return {
                'success': False,
                'encoding': None,
                'error': f'تم اكتشاف {len(face_locations)} وجوه في الصورة. يرجى رفع صورة تحتوي على وجه واحد فقط.'
            }

        # استخراج البصمة الرقمية للوجه (ناقل بأبعاد 128)
        encodings = face_recognition.face_encodings(image_array, face_locations)

        # تحويل مصفوفة NumPy إلى قائمة Python لحفظها في MongoDB
        encoding_list = encodings[0].tolist()

        return {
            'success': True,
            'encoding': encoding_list,
            'error': None
        }

    except Exception as e:
        return {
            'success': False,
            'encoding': None,
            'error': f'حدث خطأ أثناء معالجة الصورة: {str(e)}'
        }


def extract_all_face_encodings(image_bytes: bytes) -> dict:
    """
    استخراج البصمات الرقمية لجميع الوجوه المكتشفة في الصورة.
    هذه الدالة مخصصة لصور الكاميرا الحية التي قد تحتوي على عدة وجوه.

    :param image_bytes: بيانات الصورة الخام
    :return: قاموس يحتوي على:
             - 'success': True إذا نجح الاستخراج
             - 'encodings': قائمة من البصمات الرقمية لكل وجه مكتشف
             - 'face_count': عدد الوجوه المكتشفة
             - 'error': رسالة الخطأ في حالة الفشل
    """
    try:
        # تحميل الصورة وتحويلها إلى مصفوفة
        image_array = load_image_from_bytes(image_bytes)

        # اكتشاف مواقع جميع الوجوه في الصورة
        face_locations = face_recognition.face_locations(image_array)

        # التحقق من وجود وجه واحد على الأقل
        if len(face_locations) == 0:
            return {
                'success': False,
                'encodings': [],
                'face_count': 0,
                'error': 'لم يتم اكتشاف أي وجه في الصورة الواردة من الكاميرا.'
            }

        # استخراج البصمات لجميع الوجوه المكتشفة
        all_encodings = face_recognition.face_encodings(image_array, face_locations)

        # تحويل كل مصفوفة NumPy إلى قائمة Python
        encodings_list = [enc.tolist() for enc in all_encodings]

        return {
            'success': True,
            'encodings': encodings_list,
            'face_count': len(face_locations),
            'error': None
        }

    except Exception as e:
        return {
            'success': False,
            'encodings': [],
            'face_count': 0,
            'error': f'حدث خطأ أثناء معالجة صورة الكاميرا: {str(e)}'
        }


def compare_faces(known_encoding: list, unknown_encoding: list, tolerance: float = 0.6) -> dict:
    """
    مقارنة بصمة رقمية مجهولة مع بصمة رقمية محفوظة في قاعدة البيانات.

    :param known_encoding: البصمة الرقمية المحفوظة (قائمة 128 قيمة)
    :param unknown_encoding: البصمة الرقمية المجهولة (قائمة 128 قيمة)
    :param tolerance: حد التشابه (0.6 هو الافتراضي، كلما قلّ كان أكثر صرامة)
    :return: قاموس يحتوي على:
             - 'is_match': True إذا كان الوجهان متطابقين
             - 'distance': المسافة الإقليدية بين البصمتين (كلما قلّت كان أكثر تشابهاً)
    """
    # تحويل القوائم إلى مصفوفات NumPy للمعالجة
    known_array   = np.array(known_encoding)
    unknown_array = np.array(unknown_encoding)

    # حساب المسافة الإقليدية بين البصمتين
    distance = face_recognition.face_distance([known_array], unknown_array)[0]

    # تحديد ما إذا كانت المسافة ضمن حد التشابه المقبول
    is_match = bool(distance <= tolerance)

    return {
        'is_match': is_match,
        'distance': float(distance)
    }


def find_best_match(stored_encodings: list, unknown_encoding: list, tolerance: float = 0.6) -> dict:
    """
    البحث عن أفضل تطابق لبصمة رقمية مجهولة بين مجموعة من البصمات المحفوظة.

    :param stored_encodings: قائمة من القواميس {'university_id': ..., 'encoding': [...]}
    :param unknown_encoding: البصمة الرقمية المجهولة
    :param tolerance: حد التشابه
    :return: قاموس يحتوي على:
             - 'found': True إذا وُجد تطابق
             - 'university_id': الرقم الجامعي للطالب المطابق
             - 'distance': أفضل مسافة تشابه
    """
    if not stored_encodings:
        return {'found': False, 'university_id': None, 'distance': None}

    unknown_array = np.array(unknown_encoding)

    # استخراج جميع البصمات المحفوظة وتحويلها إلى مصفوفات NumPy
    known_arrays = [np.array(item['encoding']) for item in stored_encodings]

    # حساب المسافة بين البصمة المجهولة وجميع البصمات المحفوظة دفعة واحدة
    distances = face_recognition.face_distance(known_arrays, unknown_array)

    # إيجاد أصغر مسافة (أفضل تطابق)
    best_match_index = int(np.argmin(distances))
    best_distance    = float(distances[best_match_index])

    # التحقق من أن أفضل تطابق ضمن حد التشابه المقبول
    if best_distance <= tolerance:
        return {
            'found': True,
            'university_id': stored_encodings[best_match_index]['university_id'],
            'distance': best_distance
        }
    else:
        return {
            'found': False,
            'university_id': None,
            'distance': best_distance
        }
