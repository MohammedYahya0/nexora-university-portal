/**
 * أنواع قاعدة البيانات — المرحلة الثانية.
 *
 * هذه الأنواع مطابقة يدوياً لمخطط الترحيلات في `supabase/migrations`،
 * ومكتوبة بنفس شكل الأنواع المولّدة من Supabase، بحيث يمكن لاحقاً
 * استبدالها بمخرجات `supabase gen types typescript` دون تغيير بقية الشيفرة.
 *
 * ⚠️ ملاحظة: لم تُولَّد آلياً ولم تُتحقَّق من قاعدة بيانات فعلية بعد.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type AccountStatus = "active" | "pending" | "suspended" | "disabled";
export type RecordStatus = "active" | "inactive" | "archived";
export type CohortStatus = "active" | "closed" | "archived";
export type PeriodStatus = "planned" | "open" | "closed" | "archived";
export type EnrollmentStatus =
  | "active"
  | "ended"
  | "transferred"
  | "graduated"
  | "withdrawn";
export type AssignmentStatus = "active" | "ended" | "revoked" | "archived";
/** حالة الحصة/المحاضرة (المرحلة الرابعة). */
export type ScheduleStatus = "scheduled" | "cancelled" | "modified" | "archived";
/** نوع الحصة. */
export type SessionType = "lecture" | "lab" | "tutorial" | "seminar" | "other";
/** حالة الإعلان (المرحلة الرابعة). */
export type AnnouncementStatus = "draft" | "published" | "archived";
/** أولوية الإعلان. */
export type AnnouncementPriority = "low" | "normal" | "high" | "urgent";
/** نطاق جمهور الإعلان (عام للجامعة أو موجّه). */
export type AnnouncementAudience = "university" | "targeted";
/** نوع محتوى المورد في المكتبة الإلكترونية (المرحلة الرابعة). */
export type ResourceType =
  | "lecture"
  | "summary"
  | "reference"
  | "book"
  | "assignment"
  | "sample"
  | "other";
/** حالة المورد في المكتبة (نشط أو مؤرشف؛ لا حذف نهائي). */
export type ResourceStatus = "active" | "archived";
/** نوع الاختبار (المرحلة الرابعة — G). */
export type ExamType = "midterm" | "final" | "quiz" | "practical" | "oral" | "other";
/** حالة الاختبار (لا حذف نهائي؛ إلغاء أو أرشفة). */
export type ExamStatus = "scheduled" | "cancelled" | "modified" | "archived";
/** نوع حدث التقويم الأكاديمي (المرحلة الرابعة — G). */
export type CalendarEventType =
  | "semester_start"
  | "semester_end"
  | "holiday"
  | "exam_period"
  | "registration"
  | "event"
  | "other";
/** حالة حدث التقويم (لا حذف نهائي). */
export type CalendarEventStatus = "draft" | "published" | "archived";
/** حالة حدث الإشعار الخام (المرحلة الخامسة). */
export type NotificationEventStatus = "pending" | "processed" | "skipped";
/** مصادر أحداث الإشعار (المرحلة الخامسة). */
export type NotificationSourceType =
  | "announcement"
  | "calendar_event"
  | "exam"
  | "schedule"
  | "lecture"
  | "resource";
/** نوع الحدث الذي يُطلق من مصدر المحتوى. */
export type NotificationEventKind = "published" | "created" | "materially_updated";
/** نوع الإشعار المستخدم في التفضيلات والمحتوى (المرحلة الخامسة). */
export type NotificationType =
  | "announcement"
  | "schedule"
  | "lecture_resource"
  | "exam"
  | "administrative";
/** حالة مهمة Push في طابور الإرسال؛ لا حالة `delivered`. */
export type NotificationOutboxStatus =
  | "pending"
  | "processing"
  | "sent"
  | "failed"
  | "cancelled";

/** صف جدول مبني على Row + Insert + Update + Relationships. */
interface TableDef<
  Row extends Record<string, unknown>,
  Insert extends Record<string, unknown>,
  Update extends Record<string, unknown>,
  Relationships extends ReadonlyArray<{
    foreignKeyName: string;
    columns: ReadonlyArray<string>;
    referencedRelation: string;
    referencedColumns: ReadonlyArray<string>;
  }> = [],
> {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: Relationships;
}

export interface Database {
  public: {
    Tables: {
      universities: TableDef<
        {
          id: string;
          name: string;
          code: string;
          status: RecordStatus;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          name: string;
          code: string;
          status?: RecordStatus;
          created_at?: string;
          updated_at?: string;
        },
        {
          name?: string;
          code?: string;
          status?: RecordStatus;
          updated_at?: string;
        }
      >;
      colleges: TableDef<
        {
          id: string;
          university_id: string;
          name: string;
          code: string;
          status: RecordStatus;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          university_id: string;
          name: string;
          code: string;
          status?: RecordStatus;
          created_at?: string;
          updated_at?: string;
        },
        {
          name?: string;
          code?: string;
          status?: RecordStatus;
          updated_at?: string;
        },
        [
          {
            foreignKeyName: "colleges_university_id_fkey";
            columns: ["university_id"];
            referencedRelation: "universities";
            referencedColumns: ["id"];
          },
        ]
      >;
      departments: TableDef<
        {
          id: string;
          college_id: string;
          name: string;
          code: string;
          status: RecordStatus;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          college_id: string;
          name: string;
          code: string;
          status?: RecordStatus;
          created_at?: string;
          updated_at?: string;
        },
        {
          name?: string;
          code?: string;
          status?: RecordStatus;
          updated_at?: string;
        },
        [
          {
            foreignKeyName: "departments_college_id_fkey";
            columns: ["college_id"];
            referencedRelation: "colleges";
            referencedColumns: ["id"];
          },
        ]
      >;
      majors: TableDef<
        {
          id: string;
          college_id: string;
          department_id: string | null;
          name: string;
          code: string;
          status: RecordStatus;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          college_id: string;
          department_id?: string | null;
          name: string;
          code: string;
          status?: RecordStatus;
          created_at?: string;
          updated_at?: string;
        },
        {
          department_id?: string | null;
          name?: string;
          code?: string;
          status?: RecordStatus;
          updated_at?: string;
        }
      >;
      levels: TableDef<
        {
          id: string;
          major_id: string;
          ordinal: number;
          name: string;
          status: RecordStatus;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          major_id: string;
          ordinal: number;
          name: string;
          status?: RecordStatus;
          created_at?: string;
          updated_at?: string;
        },
        {
          ordinal?: number;
          name?: string;
          status?: RecordStatus;
          updated_at?: string;
        }
      >;
      cohorts: TableDef<
        {
          id: string;
          level_id: string;
          name: string;
          status: CohortStatus;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          level_id: string;
          name: string;
          status?: CohortStatus;
          created_at?: string;
          updated_at?: string;
        },
        { name?: string; status?: CohortStatus; updated_at?: string }
      >;
      sections: TableDef<
        {
          id: string;
          cohort_id: string;
          code: string;
          status: RecordStatus;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          cohort_id: string;
          code: string;
          status?: RecordStatus;
          created_at?: string;
          updated_at?: string;
        },
        { code?: string; status?: RecordStatus; updated_at?: string }
      >;
      academic_years: TableDef<
        {
          id: string;
          university_id: string;
          label: string;
          start_date: string;
          end_date: string;
          status: PeriodStatus;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          university_id: string;
          label: string;
          start_date: string;
          end_date: string;
          status?: PeriodStatus;
          created_at?: string;
          updated_at?: string;
        },
        {
          label?: string;
          start_date?: string;
          end_date?: string;
          status?: PeriodStatus;
          updated_at?: string;
        }
      >;
      semesters: TableDef<
        {
          id: string;
          academic_year_id: string;
          label: string;
          start_date: string;
          end_date: string;
          status: PeriodStatus;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          academic_year_id: string;
          label: string;
          start_date: string;
          end_date: string;
          status?: PeriodStatus;
          created_at?: string;
          updated_at?: string;
        },
        {
          label?: string;
          start_date?: string;
          end_date?: string;
          status?: PeriodStatus;
          updated_at?: string;
        }
      >;
      courses: TableDef<
        {
          id: string;
          university_id: string;
          college_id: string | null;
          code: string;
          name_ar: string;
          name_en: string | null;
          description: string | null;
          credit_hours: number | null;
          status: RecordStatus;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          university_id: string;
          college_id?: string | null;
          code: string;
          name_ar: string;
          name_en?: string | null;
          description?: string | null;
          credit_hours?: number | null;
          status?: RecordStatus;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          college_id?: string | null;
          code?: string;
          name_ar?: string;
          name_en?: string | null;
          description?: string | null;
          credit_hours?: number | null;
          status?: RecordStatus;
          updated_at?: string;
        }
      >;
      course_major_levels: TableDef<
        {
          id: string;
          course_id: string;
          major_id: string;
          level_id: string | null;
          created_at: string;
        },
        {
          id?: string;
          course_id: string;
          major_id: string;
          level_id?: string | null;
          created_at?: string;
        },
        { level_id?: string | null }
      >;
      course_offerings: TableDef<
        {
          id: string;
          course_id: string;
          university_id: string;
          college_id: string;
          major_id: string;
          level_id: string;
          cohort_id: string | null;
          section_id: string | null;
          academic_year_id: string;
          semester_id: string;
          instructor_name: string | null;
          status: RecordStatus;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          course_id: string;
          university_id: string;
          college_id: string;
          major_id: string;
          level_id: string;
          cohort_id?: string | null;
          section_id?: string | null;
          academic_year_id: string;
          semester_id: string;
          instructor_name?: string | null;
          status?: RecordStatus;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          major_id?: string;
          level_id?: string;
          cohort_id?: string | null;
          section_id?: string | null;
          academic_year_id?: string;
          semester_id?: string;
          instructor_name?: string | null;
          status?: RecordStatus;
          updated_at?: string;
        }
      >;
      schedules: TableDef<
        {
          id: string;
          offering_id: string;
          day_of_week: number;
          start_time: string;
          end_time: string;
          room: string | null;
          session_type: SessionType;
          status: ScheduleStatus;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          offering_id: string;
          day_of_week: number;
          start_time: string;
          end_time: string;
          room?: string | null;
          session_type?: SessionType;
          status?: ScheduleStatus;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          day_of_week?: number;
          start_time?: string;
          end_time?: string;
          room?: string | null;
          session_type?: SessionType;
          status?: ScheduleStatus;
          updated_at?: string;
        }
      >;
      lectures: TableDef<
        {
          id: string;
          offering_id: string;
          schedule_id: string | null;
          lecture_date: string;
          start_time: string | null;
          end_time: string | null;
          room: string | null;
          topic: string | null;
          status: ScheduleStatus;
          notes: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          offering_id: string;
          schedule_id?: string | null;
          lecture_date: string;
          start_time?: string | null;
          end_time?: string | null;
          room?: string | null;
          topic?: string | null;
          status?: ScheduleStatus;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          schedule_id?: string | null;
          lecture_date?: string;
          start_time?: string | null;
          end_time?: string | null;
          room?: string | null;
          topic?: string | null;
          status?: ScheduleStatus;
          notes?: string | null;
          updated_at?: string;
        }
      >;
      announcements: TableDef<
        {
          id: string;
          university_id: string;
          title: string;
          body: string;
          status: AnnouncementStatus;
          priority: AnnouncementPriority;
          audience_scope: AnnouncementAudience;
          published_at: string | null;
          starts_at: string | null;
          ends_at: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          university_id: string;
          title: string;
          body: string;
          status?: AnnouncementStatus;
          priority?: AnnouncementPriority;
          audience_scope?: AnnouncementAudience;
          published_at?: string | null;
          starts_at?: string | null;
          ends_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          title?: string;
          body?: string;
          status?: AnnouncementStatus;
          priority?: AnnouncementPriority;
          audience_scope?: AnnouncementAudience;
          published_at?: string | null;
          starts_at?: string | null;
          ends_at?: string | null;
          updated_at?: string;
        }
      >;
      announcement_targets: TableDef<
        {
          id: string;
          announcement_id: string;
          university_id: string;
          college_id: string | null;
          department_id: string | null;
          major_id: string | null;
          level_id: string | null;
          cohort_id: string | null;
          section_id: string | null;
          created_at: string;
        },
        {
          id?: string;
          announcement_id: string;
          university_id: string;
          college_id?: string | null;
          department_id?: string | null;
          major_id?: string | null;
          level_id?: string | null;
          cohort_id?: string | null;
          section_id?: string | null;
          created_at?: string;
        },
        {
          college_id?: string | null;
          department_id?: string | null;
          major_id?: string | null;
          level_id?: string | null;
          cohort_id?: string | null;
          section_id?: string | null;
        }
      >;
      exams: TableDef<
        {
          id: string;
          offering_id: string;
          exam_type: ExamType;
          title: string | null;
          exam_date: string;
          start_time: string | null;
          end_time: string | null;
          duration_minutes: number | null;
          location: string | null;
          status: ExamStatus;
          notes: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          offering_id: string;
          exam_type?: ExamType;
          title?: string | null;
          exam_date: string;
          start_time?: string | null;
          end_time?: string | null;
          duration_minutes?: number | null;
          location?: string | null;
          status?: ExamStatus;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          offering_id?: string;
          exam_type?: ExamType;
          title?: string | null;
          exam_date?: string;
          start_time?: string | null;
          end_time?: string | null;
          duration_minutes?: number | null;
          location?: string | null;
          status?: ExamStatus;
          notes?: string | null;
          updated_at?: string;
        }
      >;
      academic_calendar_events: TableDef<
        {
          id: string;
          university_id: string;
          academic_year_id: string | null;
          semester_id: string | null;
          college_id: string | null;
          major_id: string | null;
          level_id: string | null;
          cohort_id: string | null;
          title: string;
          description: string | null;
          event_type: CalendarEventType;
          starts_at: string;
          ends_at: string | null;
          all_day: boolean;
          status: CalendarEventStatus;
          published_at: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          university_id: string;
          academic_year_id?: string | null;
          semester_id?: string | null;
          college_id?: string | null;
          major_id?: string | null;
          level_id?: string | null;
          cohort_id?: string | null;
          title: string;
          description?: string | null;
          event_type?: CalendarEventType;
          starts_at: string;
          ends_at?: string | null;
          all_day?: boolean;
          status?: CalendarEventStatus;
          published_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          academic_year_id?: string | null;
          semester_id?: string | null;
          college_id?: string | null;
          major_id?: string | null;
          level_id?: string | null;
          cohort_id?: string | null;
          title?: string;
          description?: string | null;
          event_type?: CalendarEventType;
          starts_at?: string;
          ends_at?: string | null;
          all_day?: boolean;
          status?: CalendarEventStatus;
          published_at?: string | null;
          updated_at?: string;
        }
      >;
      resources: TableDef<
        {
          id: string;
          university_id: string;
          college_id: string | null;
          course_id: string | null;
          offering_id: string | null;
          major_id: string | null;
          level_id: string | null;
          cohort_id: string | null;
          section_id: string | null;
          title: string;
          description: string | null;
          resource_type: ResourceType;
          storage_path: string;
          file_name: string | null;
          mime_type: string | null;
          file_size: number | null;
          status: ResourceStatus;
          uploaded_by: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          university_id: string;
          college_id?: string | null;
          course_id?: string | null;
          offering_id?: string | null;
          major_id?: string | null;
          level_id?: string | null;
          cohort_id?: string | null;
          section_id?: string | null;
          title: string;
          description?: string | null;
          resource_type?: ResourceType;
          storage_path: string;
          file_name?: string | null;
          mime_type?: string | null;
          file_size?: number | null;
          status?: ResourceStatus;
          uploaded_by?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          college_id?: string | null;
          course_id?: string | null;
          offering_id?: string | null;
          major_id?: string | null;
          level_id?: string | null;
          cohort_id?: string | null;
          section_id?: string | null;
          title?: string;
          description?: string | null;
          resource_type?: ResourceType;
          storage_path?: string;
          file_name?: string | null;
          mime_type?: string | null;
          file_size?: number | null;
          status?: ResourceStatus;
          updated_at?: string;
        }
      >;
      profiles: TableDef<
        {
          id: string;
          full_name: string;
          phone: string | null;
          status: AccountStatus;
          created_at: string;
          updated_at: string;
        },
        {
          id: string;
          full_name: string;
          phone?: string | null;
          status?: AccountStatus;
          created_at?: string;
          updated_at?: string;
        },
        {
          full_name?: string;
          phone?: string | null;
          status?: AccountStatus;
          updated_at?: string;
        }
      >;
      students: TableDef<
        {
          id: string;
          student_number: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id: string;
          student_number?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        { student_number?: string | null; updated_at?: string }
      >;
      roles: TableDef<
        {
          id: string;
          key: string;
          name_ar: string;
          description: string | null;
          is_system: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          key: string;
          name_ar: string;
          description?: string | null;
          is_system?: boolean;
          created_at?: string;
          updated_at?: string;
        },
        {
          name_ar?: string;
          description?: string | null;
          is_system?: boolean;
          updated_at?: string;
        }
      >;
      permissions: TableDef<
        {
          id: string;
          key: string;
          description: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          key: string;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        { description?: string | null; updated_at?: string }
      >;
      role_permissions: TableDef<
        { role_id: string; permission_id: string; created_at: string },
        { role_id: string; permission_id: string; created_at?: string },
        { role_id?: string; permission_id?: string }
      >;
      role_assignments: TableDef<
        {
          id: string;
          profile_id: string;
          role_id: string;
          university_id: string | null;
          college_id: string | null;
          department_id: string | null;
          major_id: string | null;
          level_id: string | null;
          cohort_id: string | null;
          section_id: string | null;
          start_date: string | null;
          end_date: string | null;
          status: AssignmentStatus;
          granted_by: string | null;
          modified_by: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          profile_id: string;
          role_id: string;
          university_id?: string | null;
          college_id?: string | null;
          department_id?: string | null;
          major_id?: string | null;
          level_id?: string | null;
          cohort_id?: string | null;
          section_id?: string | null;
          start_date?: string | null;
          end_date?: string | null;
          status?: AssignmentStatus;
          granted_by?: string | null;
          modified_by?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          status?: AssignmentStatus;
          end_date?: string | null;
          updated_at?: string;
        }
      >;
      delegate_assignments: TableDef<
        {
          id: string;
          profile_id: string;
          role_id: string;
          university_id: string;
          college_id: string | null;
          department_id: string | null;
          major_id: string | null;
          level_id: string | null;
          cohort_id: string | null;
          section_id: string | null;
          start_date: string;
          end_date: string | null;
          status: AssignmentStatus;
          assigned_by: string | null;
          modified_by: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          profile_id: string;
          role_id: string;
          university_id: string;
          college_id?: string | null;
          department_id?: string | null;
          major_id?: string | null;
          level_id?: string | null;
          cohort_id?: string | null;
          section_id?: string | null;
          start_date?: string;
          end_date?: string | null;
          status?: AssignmentStatus;
          assigned_by?: string | null;
          modified_by?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          status?: AssignmentStatus;
          end_date?: string | null;
          updated_at?: string;
        }
      >;
      student_enrollments: TableDef<
        {
          id: string;
          student_id: string;
          major_id: string;
          level_id: string;
          cohort_id: string;
          section_id: string | null;
          start_date: string;
          end_date: string | null;
          status: EnrollmentStatus;
          reason: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          student_id: string;
          major_id: string;
          level_id: string;
          cohort_id: string;
          section_id?: string | null;
          start_date?: string;
          end_date?: string | null;
          status?: EnrollmentStatus;
          reason?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          status?: EnrollmentStatus;
          end_date?: string | null;
          reason?: string | null;
          updated_at?: string;
        }
      >;
      audit_logs: TableDef<
        {
          id: string;
          actor_profile_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          occurred_at: string;
          old_values: Json | null;
          new_values: Json | null;
          university_id: string | null;
        },
        {
          id?: string;
          actor_profile_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          occurred_at?: string;
          old_values?: Json | null;
          new_values?: Json | null;
          university_id?: string | null;
        },
        never
      >;
      /* ===== المرحلة الخامسة: الإشعارات (ترحيل 023) ===== */
      notification_events: TableDef<
        {
          id: string;
          idempotency_key: string;
          source_type: NotificationSourceType;
          source_id: string;
          actor_profile_id: string | null;
          event_kind: NotificationEventKind;
          source_version: string;
          university_id: string;
          metadata: Json;
          status: NotificationEventStatus;
          processed_at: string | null;
          created_at: string;
        },
        {
          id?: string;
          idempotency_key: string;
          source_type: NotificationSourceType;
          source_id: string;
          actor_profile_id?: string | null;
          event_kind: NotificationEventKind;
          source_version: string;
          university_id: string;
          metadata?: Json;
          status?: NotificationEventStatus;
          processed_at?: string | null;
          created_at?: string;
        },
        {
          status?: NotificationEventStatus;
          processed_at?: string | null;
          metadata?: Json;
        }
      >;
      notifications: TableDef<
        {
          id: string;
          event_id: string;
          university_id: string;
          notification_type: NotificationType;
          event_type: NotificationSourceType;
          title: string;
          body: string;
          action_path: string | null;
          source_type: NotificationSourceType;
          source_id: string;
          created_by: string | null;
          created_at: string;
        },
        {
          id?: string;
          event_id: string;
          university_id: string;
          notification_type: NotificationType;
          event_type: NotificationSourceType;
          title: string;
          body: string;
          action_path?: string | null;
          source_type: NotificationSourceType;
          source_id: string;
          created_by?: string | null;
          created_at?: string;
        },
        never
      >;
      notification_targets: TableDef<
        {
          id: string;
          notification_id: string;
          university_id: string;
          college_id: string | null;
          department_id: string | null;
          major_id: string | null;
          level_id: string | null;
          cohort_id: string | null;
          section_id: string | null;
          target_user_id: string | null;
          created_at: string;
        },
        {
          id?: string;
          notification_id: string;
          university_id: string;
          college_id?: string | null;
          department_id?: string | null;
          major_id?: string | null;
          level_id?: string | null;
          cohort_id?: string | null;
          section_id?: string | null;
          target_user_id?: string | null;
          created_at?: string;
        },
        never
      >;
      notification_recipients: TableDef<
        {
          id: string;
          notification_id: string;
          user_id: string;
          created_at: string;
          read_at: string | null;
          archived_at: string | null;
          in_app_visible: boolean;
        },
        {
          id?: string;
          notification_id: string;
          user_id: string;
          created_at?: string;
          read_at?: string | null;
          archived_at?: string | null;
          in_app_visible?: boolean;
        },
        {
          read_at?: string | null;
          archived_at?: string | null;
          in_app_visible?: boolean;
        }
      >;
      notification_preferences: TableDef<
        {
          user_id: string;
          notification_type: NotificationType;
          in_app_enabled: boolean;
          push_enabled: boolean;
          updated_at: string;
        },
        {
          user_id: string;
          notification_type: NotificationType;
          in_app_enabled?: boolean;
          push_enabled?: boolean;
          updated_at?: string;
        },
        {
          in_app_enabled?: boolean;
          push_enabled?: boolean;
          updated_at?: string;
        }
      >;
      push_subscriptions: TableDef<
        {
          id: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          device_label: string | null;
          user_agent: string | null;
          created_at: string;
          updated_at: string;
          last_used_at: string | null;
          revoked_at: string | null;
        },
        {
          id?: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          device_label?: string | null;
          user_agent?: string | null;
          created_at?: string;
          updated_at?: string;
          last_used_at?: string | null;
          revoked_at?: string | null;
        },
        {
          device_label?: string | null;
          user_agent?: string | null;
          last_used_at?: string | null;
          revoked_at?: string | null;
        }
      >;
      notification_outbox: TableDef<
        {
          id: string;
          recipient_id: string;
          channel: "push";
          status: NotificationOutboxStatus;
          attempt_count: number;
          next_attempt_at: string | null;
          last_attempt_at: string | null;
          sent_at: string | null;
          last_error_code: string | null;
          last_error_summary: string | null;
          locked_at: string | null;
          locked_by: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          recipient_id: string;
          channel?: "push";
          status?: NotificationOutboxStatus;
          attempt_count?: number;
          next_attempt_at?: string | null;
          last_attempt_at?: string | null;
          sent_at?: string | null;
          last_error_code?: string | null;
          last_error_summary?: string | null;
          locked_at?: string | null;
          locked_by?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          status?: NotificationOutboxStatus;
          attempt_count?: number;
          next_attempt_at?: string | null;
          last_attempt_at?: string | null;
          sent_at?: string | null;
          last_error_code?: string | null;
          last_error_summary?: string | null;
          locked_at?: string | null;
          locked_by?: string | null;
        }
      >;
      notification_delivery_attempts: TableDef<
        {
          id: string;
          outbox_id: string;
          attempt_no: number;
          outcome: "sent" | "failed_transient" | "failed_permanent" | "skipped";
          provider_status: number | null;
          error_summary: string | null;
          created_at: string;
        },
        {
          id?: string;
          outbox_id: string;
          attempt_no: number;
          outcome: "sent" | "failed_transient" | "failed_permanent" | "skipped";
          provider_status?: number | null;
          error_summary?: string | null;
          created_at?: string;
        },
        never
      >;
    };
    Views: { [_ in never]: never };
    Functions: {
      set_updated_at: { Args: Record<string, never>; Returns: unknown };
      handle_new_user: { Args: Record<string, never>; Returns: unknown };
      guard_profile_status: { Args: Record<string, never>; Returns: unknown };
      current_profile_id: { Args: Record<string, never>; Returns: string | null };
      is_system_admin: { Args: Record<string, never>; Returns: boolean };
      has_permission: { Args: { p_key: string }; Returns: boolean };
      can_access_scope: {
        Args: {
          p_university?: string | null;
          p_college?: string | null;
          p_major?: string | null;
          p_level?: string | null;
          p_cohort?: string | null;
        };
        Returns: boolean;
      };
      can_access_university: { Args: { p_university: string }; Returns: boolean };
      can_access_college: { Args: { p_college: string }; Returns: boolean };
      can_access_major: { Args: { p_major: string }; Returns: boolean };
      can_access_level: { Args: { p_level: string }; Returns: boolean };
      can_access_cohort: { Args: { p_cohort: string }; Returns: boolean };
      can_access_academic_year: { Args: { p_year: string }; Returns: boolean };
      can_access_semester: { Args: { p_semester: string }; Returns: boolean };
      can_access_student: { Args: { p_student: string }; Returns: boolean };
      storage_university_id: { Args: { p_name: string }; Returns: string | null };
      write_audit_log: {
        Args: {
          p_action: string;
          p_entity_type: string;
          p_entity_id: string | null;
          p_old_values?: Json | null;
          p_new_values?: Json | null;
          p_university_id?: string | null;
        };
        Returns: string;
      };
      assign_role: {
        Args: {
          p_profile_id: string;
          p_role_key: string;
          p_university_id?: string | null;
          p_college_id?: string | null;
          p_major_id?: string | null;
          p_level_id?: string | null;
          p_cohort_id?: string | null;
          p_start_date?: string | null;
          p_end_date?: string | null;
        };
        Returns: string;
      };
      assign_delegate: {
        Args: {
          p_email: string;
          p_university_id: string;
          p_college_id?: string | null;
          p_department_id?: string | null;
          p_major_id?: string | null;
          p_level_id?: string | null;
          p_cohort_id?: string | null;
          p_section_id?: string | null;
          p_start_date?: string | null;
          p_end_date?: string | null;
        };
        Returns: string;
      };
      update_delegate: {
        Args: {
          p_assignment_id: string;
          p_college_id?: string | null;
          p_department_id?: string | null;
          p_major_id?: string | null;
          p_level_id?: string | null;
          p_cohort_id?: string | null;
          p_section_id?: string | null;
          p_start_date?: string | null;
          p_end_date?: string | null;
        };
        Returns: undefined;
      };
      set_delegate_status: {
        Args: { p_assignment_id: string; p_status: string; p_reason?: string | null };
        Returns: undefined;
      };
      set_student_enrollment: {
        Args: {
          p_student_id: string;
          p_major_id: string;
          p_level_id: string;
          p_cohort_id: string;
          p_section_id?: string | null;
          p_reason?: string | null;
        };
        Returns: string;
      };
      find_profile_by_email: { Args: { p_email: string }; Returns: string | null };
      create_student: {
        Args: {
          p_email: string;
          p_full_name: string;
          p_student_number: string | null;
          p_major_id: string;
          p_level_id: string;
          p_cohort_id: string;
          p_section_id?: string | null;
        };
        Returns: string;
      };
      update_student: {
        Args: {
          p_student_id: string;
          p_full_name: string;
          p_phone?: string | null;
          p_student_number?: string | null;
          p_status?: string | null;
        };
        Returns: undefined;
      };
      end_student_enrollment: {
        Args: {
          p_student_id: string;
          p_status: string;
          p_reason?: string | null;
        };
        Returns: undefined;
      };
      scope_covers: {
        Args: {
          p_university?: string | null;
          p_college?: string | null;
          p_department?: string | null;
          p_major?: string | null;
          p_level?: string | null;
          p_cohort?: string | null;
          p_section?: string | null;
        };
        Returns: boolean;
      };
      scope_intersects: {
        Args: {
          p_university?: string | null;
          p_college?: string | null;
          p_department?: string | null;
          p_major?: string | null;
          p_level?: string | null;
          p_cohort?: string | null;
          p_section?: string | null;
        };
        Returns: boolean;
      };
      is_in_university: { Args: { p_university: string }; Returns: boolean };
      student_matches_scope: {
        Args: {
          p_university?: string | null;
          p_college?: string | null;
          p_department?: string | null;
          p_major?: string | null;
          p_level?: string | null;
          p_cohort?: string | null;
          p_section?: string | null;
        };
        Returns: boolean;
      };
      course_visible: { Args: { p_course: string }; Returns: boolean };
      course_manageable: { Args: { p_course: string }; Returns: boolean };
      offering_in_scope: { Args: { p_offering: string }; Returns: boolean };
      offering_matches_student: { Args: { p_offering: string }; Returns: boolean };
      read_audit_logs: {
        Args: { p_limit?: number };
        Returns: {
          id: string;
          actor_profile_id: string | null;
          actor_name: string | null;
          actor_role_key: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          occurred_at: string;
          old_values: Json | null;
          new_values: Json | null;
          university_id: string | null;
          university_name: string | null;
        }[];
      };
      notification_create_from_event: { Args: { p_event: string }; Returns: string | null };
      /* المرحلة الخامسة — الخطوة F (واجهات الإشعارات، بلا ترحيل جديد). */
      notification_mark_read: { Args: { p_recipient: string }; Returns: undefined };
      notification_mark_all_read: { Args: Record<string, never>; Returns: number };
      notification_unread_count: { Args: Record<string, never>; Returns: number };
      notification_admin_summary: {
        Args: {
          p_from?: string;
          p_to?: string;
          p_type?: string | null;
          p_status?: string | null;
        };
        Returns: Array<{
          notifications_count: number;
          recipients_count: number;
          unread_count: number;
          push_sent: number;
          push_failed: number;
        }>;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
}

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export type TablesInsert<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];

export type University = Tables<"universities">;
export type College = Tables<"colleges">;
export type Department = Tables<"departments">;
export type Major = Tables<"majors">;
export type Level = Tables<"levels">;
export type Cohort = Tables<"cohorts">;
export type Section = Tables<"sections">;
export type AcademicYear = Tables<"academic_years">;
export type Semester = Tables<"semesters">;
export type Course = Tables<"courses">;
export type CourseMajorLevel = Tables<"course_major_levels">;
export type CourseOffering = Tables<"course_offerings">;
export type Schedule = Tables<"schedules">;
export type Lecture = Tables<"lectures">;
export type Profile = Tables<"profiles">;
export type StudentRecord = Tables<"students">;
export type Role = Tables<"roles">;
export type Permission = Tables<"permissions">;
export type RoleAssignment = Tables<"role_assignments">;
export type DelegateAssignment = Tables<"delegate_assignments">;
export type StudentEnrollment = Tables<"student_enrollments">;
export type AuditLog = Tables<"audit_logs">;
