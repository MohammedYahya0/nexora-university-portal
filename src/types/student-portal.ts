/**
 * نماذج العرض الخاصة بمساحة الطالب (المرحلة الرابعة — H).
 *
 * هذه نماذج للعرض فقط تُبنى على الخادم من صفوف قاعدة البيانات التي تسمح بها
 * RLS. لا تحتوي على أي قيمة تجريبية أو محسوبة بشكل اعتباطي.
 */

export interface StudentProfileView {
  id: string;
  fullName: string;
  email: string | null;
  studentNumber: string | null;
  phone: string | null;
  status: string;
}

export interface StudentAffiliationView {
  universityName: string;
  collegeName: string;
  majorName: string;
  levelName: string;
  cohortName: string;
  academicYear: string;
}

/** مقرر يظهر للطالب ضمن انتسابه، مع اسم المحاضر من الطرح المرتبط. */
export interface StudentCourseItem {
  id: string;
  code: string;
  title: string;
  description: string | null;
  creditHours: number | null;
  instructorName: string | null;
  majorName: string;
  levelName: string | null;
}
