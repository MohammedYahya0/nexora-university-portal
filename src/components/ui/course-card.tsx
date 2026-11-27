import { createElement } from "react";
import { Clock, GraduationCap, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { headingTag, type HeadingLevel } from "@/lib/heading";
import type { Course, CourseColorKey } from "@/types";

const accentBar: Record<CourseColorKey, string> = {
  primary: "bg-primary",
  accent: "bg-accent",
  info: "bg-info",
  warning: "bg-warning",
  success: "bg-success",
};

const accentText: Record<CourseColorKey, string> = {
  primary: "text-primary",
  accent: "text-accent",
  info: "text-info",
  warning: "text-warning",
  success: "text-success",
};

export interface CourseCardProps {
  course: Course;
  className?: string;
  /** مستوى عنوان المقرر. الافتراضي `3`؛ استخدم `2` في صفحات القوائم. */
  level?: HeadingLevel;
}

export function CourseCard({ course, className, level = 3 }: CourseCardProps) {
  const progress = Math.min(100, Math.max(0, course.progress));

  return (
    <article
      className={cn(
        "flex h-full flex-col gap-3 overflow-hidden rounded-[var(--radius-card)] border border-border bg-card shadow-card",
        className,
      )}
    >
      <span aria-hidden="true" className={cn("h-1 w-full", accentBar[course.colorKey])} />

      <div className="flex flex-1 flex-col gap-3 px-5 pb-4 pt-3">
        <div className="flex items-start justify-between gap-3">
          {createElement(
            headingTag(level),
            { className: "text-base font-semibold leading-snug text-foreground" },
            course.title,
          )}
          <span
            className={cn(
              "dir-ltr shrink-0 rounded-[var(--radius-control)] bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums",
              accentText[course.colorKey],
            )}
          >
            {course.code}
          </span>
        </div>

        <p className="line-clamp-2 text-sm text-muted-foreground">{course.description}</p>

        <dl className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <dt className="sr-only">أستاذ المقرر</dt>
            <UserRound className="size-3.5" aria-hidden="true" />
            <dd>{course.instructor}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt className="sr-only">الساعات المعتمدة</dt>
            <GraduationCap className="size-3.5" aria-hidden="true" />
            <dd>{course.credits} ساعات معتمدة</dd>
          </div>
        </dl>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">نسبة إنجاز المقرر</span>
            <span className="font-semibold tabular-nums text-foreground">{progress}%</span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`نسبة إنجاز مقرر ${course.title}`}
            className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
          >
            <span
              className={cn("block h-full rounded-full", accentBar[course.colorKey])}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>
    </article>
  );
}

export interface ScheduleCardProps {
  courseCode: string;
  courseTitle: string;
  start: string;
  end: string;
  hall: string;
  typeLabel: string;
  colorKey?: CourseColorKey;
  className?: string;
  /** مستوى عنوان المحاضرة. الافتراضي `3`؛ استخدم `2` في صفحات القوائم. */
  level?: HeadingLevel;
}

export function ScheduleCard({
  courseCode,
  courseTitle,
  start,
  end,
  hall,
  typeLabel,
  colorKey = "primary",
  className,
  level = 3,
}: ScheduleCardProps) {
  return (
    <article
      className={cn(
        "flex items-start gap-3 rounded-[var(--radius-control)] border border-border bg-card p-3",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("mt-0.5 h-full min-h-10 w-1 shrink-0 rounded-full", accentBar[colorKey])}
      />

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="dir-ltr rounded bg-muted px-1.5 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
            {courseCode}
          </span>
          <span className="text-xs text-muted-foreground">{typeLabel}</span>
        </div>

        {createElement(
          headingTag(level),
          { className: "truncate text-sm font-semibold text-foreground" },
          courseTitle,
        )}

        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" aria-hidden="true" />
            <span className="tabular-nums">
              {start} – {end}
            </span>
          </span>
          <span>{hall}</span>
        </p>
      </div>
    </article>
  );
}
