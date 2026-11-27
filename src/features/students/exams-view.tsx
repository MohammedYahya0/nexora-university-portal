"use client";

import { ClipboardList } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { Tabs } from "@/components/navigation/tabs";
import { ExamCard } from "@/components/ui/exam-card";
import type { Course, Exam } from "@/types";

export interface ExamsViewProps {
  exams: Exam[];
  courses: Course[];
}

export function ExamsView({ exams, courses }: ExamsViewProps) {
  const courseById = new Map(courses.map((course) => [course.id, course]));

  const upcoming = exams
    .filter((exam) => exam.status !== "completed")
    .sort((a, b) => a.date.localeCompare(b.date));

  const completed = exams
    .filter((exam) => exam.status === "completed")
    .sort((a, b) => b.date.localeCompare(a.date));

  function renderList(items: Exam[], emptyTitle: string, emptyDescription: string) {
    if (items.length === 0) {
      return <EmptyState icon={<ClipboardList />} title={emptyTitle} description={emptyDescription} />;
    }

    return (
      <ul className="grid gap-4 lg:grid-cols-2">
        {items.map((exam) => {
          const course = courseById.get(exam.courseId);
          return (
            <li key={exam.id}>
              <ExamCard
                exam={exam}
                courseCode={course?.code ?? "—"}
                courseTitle={course?.title ?? "مقرر غير معروف"}
                level={2}
              />
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <Tabs
      label="عرض الاختبارات"
      items={[
        {
          id: "upcoming",
          label: "القادمة",
          badge: upcoming.length,
          content: renderList(
            upcoming,
            "لا اختبارات قادمة",
            "لا توجد اختبارات مجدولة حالياً على مستواك.",
          ),
        },
        {
          id: "completed",
          label: "المنتهية",
          badge: completed.length,
          content: renderList(
            completed,
            "لا اختبارات منتهية",
            "لم يُسجَّل أي اختبار منتهٍ بعد في هذه البيانات التجريبية.",
          ),
        },
      ]}
    />
  );
}
