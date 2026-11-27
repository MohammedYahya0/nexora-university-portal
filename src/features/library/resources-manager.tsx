"use client";

/**
 * مدير المكتبة الإلكترونية (`resources`) — المرحلة الرابعة (المرحلة الفرعية F).
 *
 * لماذا مكوّن مخصّص بدل المدير العام (`AcademicManager`)؟ لأن الرفع يستقبل ملفاً
 * (`FormData`) لا قيماً نصية فقط، ويُنفَّذ على مرحلتين (إدراج الصف ثم رفع الملف
 * إلى الحاوية الخاصة)، والتنزيل يتطلب توليد signed URL قصير العمر على الخادم.
 *
 * الإخفاء/الإظهار حسب الصلاحية تجربة استخدام فقط؛ التفويض النهائي في إجراءات
 * الخادم (`resource-actions.ts`) وفي RLS بقاعدة البيانات. لا رابط عام للملف هنا.
 */

import { useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, Download, Eye, FileUp, Plus } from "lucide-react";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/empty-state";
import { Modal } from "@/components/feedback/modal";
import { useToast } from "@/components/feedback/toast";
import { Pagination } from "@/components/navigation/pagination";
import { DataTable, type Column } from "@/components/tables/data-table";
import { Button, IconButton } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input, SearchInput, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { AcademicStatusBadge } from "@/features/shared/academic-status-badge";
import {
  RESOURCE_STATUS_OPTIONS,
  RESOURCE_TYPE_OPTIONS,
} from "@/features/shared/academic-options";
import {
  archiveResourceAction,
  createResourceAction,
  createResourceDownloadUrlAction,
} from "@/features/library/resource-actions";
import { formatDate, formatFileSize } from "@/lib/format";
import { resourceTypeLabel } from "@/lib/status-labels";
import type { AcademicResource } from "@/types/academic";

const PAGE_SIZE = 10;

/* ============================ خيارات النطاق ============================ */

export interface LibraryParentOption {
  id: string;
  name: string;
}
export interface LibraryCourseOption {
  id: string;
  label: string;
  universityId: string;
}
export interface LibraryOfferingOption {
  id: string;
  label: string;
  universityId: string;
  courseId: string;
}
export interface LibraryMajorOption {
  id: string;
  name: string;
  universityId: string;
}
export interface LibraryLevelOption {
  id: string;
  name: string;
  majorId: string;
}
export interface LibraryCohortOption {
  id: string;
  name: string;
  levelId: string;
}
export interface LibrarySectionOption {
  id: string;
  name: string;
  cohortId: string;
}

export interface ResourcesManagerProps {
  rows: AcademicResource[];
  universities: LibraryParentOption[];
  courses: LibraryCourseOption[];
  offerings: LibraryOfferingOption[];
  majors: LibraryMajorOption[];
  levels: LibraryLevelOption[];
  cohorts: LibraryCohortOption[];
  sections: LibrarySectionOption[];
  canCreate: boolean;
  canArchive: boolean;
  canDownload: boolean;
}

type Values = Record<string, string>;

const EMPTY_VALUES: Values = {
  universityId: "",
  courseId: "",
  offeringId: "",
  majorId: "",
  levelId: "",
  cohortId: "",
  sectionId: "",
  title: "",
  description: "",
  resourceType: "other",
};

/** يبني خيارات `SelectOption` من قائمة آباء. */
function toOptions(items: LibraryParentOption[]) {
  return items.map((item) => ({ value: item.id, label: item.name }));
}

export function ResourcesManager({
  rows,
  universities,
  courses,
  offerings,
  majors,
  levels,
  cohorts,
  sections,
  canCreate,
  canArchive,
  canDownload,
}: ResourcesManagerProps) {
  const router = useRouter();
  const { toast } = useToast();
  const formId = useId();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [universityFilter, setUniversityFilter] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [sortKey, setSortKey] = useState("created");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [values, setValues] = useState<Values>({
    ...EMPTY_VALUES,
    universityId: universities[0]?.id ?? "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const [pendingArchive, setPendingArchive] = useState<AcademicResource | null>(null);
  const [detailsRow, setDetailsRow] = useState<AcademicResource | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  /* ============================ النموذج ============================ */

  /** يحدّث قيمة ويصفّر الأبعاد الأعمق عند تغيّر أحد الآباء. */
  function setValue(key: string, value: string) {
    setValues((current) => {
      const next = { ...current, [key]: value };
      if (key === "universityId") {
        next.courseId = "";
        next.offeringId = "";
        next.majorId = "";
        next.levelId = "";
        next.cohortId = "";
        next.sectionId = "";
      }
      if (key === "courseId") next.offeringId = "";
      if (key === "offeringId") {
        next.courseId = "";
        next.majorId = "";
        next.levelId = "";
        next.cohortId = "";
        next.sectionId = "";
      }
      if (key === "majorId") {
        next.levelId = "";
        next.cohortId = "";
        next.sectionId = "";
      }
      if (key === "levelId") {
        next.cohortId = "";
        next.sectionId = "";
      }
      if (key === "cohortId") next.sectionId = "";
      return next;
    });
  }

  function openCreate() {
    setValues({ ...EMPTY_VALUES, universityId: universities[0]?.id ?? "" });
    setFile(null);
    setErrors({});
    setFormOpen(true);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!file) {
      setErrors({ file: "اختر ملفاً للرفع." });
      toast({ title: "الملف مطلوب", tone: "danger" });
      return;
    }

    setErrors({});
    const formData = new FormData();
    formData.set("file", file);
    for (const [key, value] of Object.entries(values)) formData.set(key, value);

    setBusy(true);
    try {
      const result = await createResourceAction(formData);
      if (result.status === "success") {
        toast({ title: "تم الرفع", description: result.message, tone: "success" });
        setFormOpen(false);
        router.refresh();
        return;
      }
      setErrors(result.fieldErrors ?? {});
      toast({ title: "تعذّر الرفع", description: result.message, tone: "danger" });
    } catch {
      toast({
        title: "تعذّر الرفع",
        description: "حدث خطأ غير متوقع أثناء الرفع. حاول مرة أخرى.",
        tone: "danger",
      });
    } finally {
      setBusy(false);
    }
  }

  /* ============================ التنزيل والأرشفة ============================ */

  async function handleDownload(row: AcademicResource) {
    if (downloadingId) return;
    setDownloadingId(row.id);
    try {
      const result = await createResourceDownloadUrlAction({ id: row.id });
      if (result.status === "success") {
        const anchor = document.createElement("a");
        anchor.href = result.url;
        anchor.rel = "noopener";
        anchor.download = result.fileName;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        return;
      }
      toast({ title: "تعذّر التنزيل", description: result.message, tone: "danger" });
    } catch {
      toast({
        title: "تعذّر التنزيل",
        description: "حدث خطأ غير متوقع أثناء إنشاء رابط التنزيل. حاول مرة أخرى.",
        tone: "danger",
      });
    } finally {
      setDownloadingId(null);
    }
  }

  async function confirmArchive() {
    if (!pendingArchive || busy) return;
    setBusy(true);
    try {
      const result = await archiveResourceAction({ id: pendingArchive.id });
      if (result.status === "success") {
        toast({ title: "تمت الأرشفة", description: result.message, tone: "success" });
        router.refresh();
        return;
      }
      toast({ title: "تعذّرت الأرشفة", description: result.message, tone: "danger" });
    } catch {
      toast({
        title: "تعذّرت الأرشفة",
        description: "حدث خطأ غير متوقع أثناء الأرشفة. حاول مرة أخرى.",
        tone: "danger",
      });
    } finally {
      setBusy(false);
      setPendingArchive(null);
    }
  }

  /* ============================ التصفية والترتيب ============================ */

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (statusFilter && row.status !== statusFilter) return false;
      if (universityFilter && row.universityId !== universityFilter) return false;
      if (courseFilter && row.courseId !== courseFilter) return false;
      if (typeFilter && row.resourceType !== typeFilter) return false;
      if (q) {
        const haystack = [
          row.title,
          row.description,
          row.courseName,
          row.courseCode,
          row.scopeSummary,
          row.universityName,
          row.fileName,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [rows, query, statusFilter, universityFilter, courseFilter, typeFilter]);

  const sorted = useMemo(() => {
    const list = [...filtered];
    const dir = sortDir === "asc" ? 1 : -1;
    list.sort((a, b) => {
      switch (sortKey) {
        case "title":
          return a.title.localeCompare(b.title, "ar") * dir;
        case "size":
          return ((a.fileSize ?? 0) - (b.fileSize ?? 0)) * dir;
        case "type":
          return a.resourceType.localeCompare(b.resourceType) * dir;
        default:
          return a.createdAt.localeCompare(b.createdAt) * dir;
      }
    });
    return list;
  }, [filtered, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  /* ============================ الأعمدة ============================ */

  const columns: Column<AcademicResource>[] = [
    {
      key: "title",
      header: "المورد",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{row.title}</span>
          <span className="text-xs text-muted-foreground">
            {row.courseName ? `${row.courseName} (${row.courseCode ?? "—"})` : row.universityName}
          </span>
        </div>
      ),
    },
    {
      key: "type",
      header: "التصنيف",
      cell: (row) => <span className="text-sm text-foreground">{resourceTypeLabel(row.resourceType)}</span>,
    },
    {
      key: "scope",
      header: "النطاق",
      cell: (row) => <span className="text-xs text-muted-foreground">{row.scopeSummary}</span>,
      hiddenOnMobile: true,
    },
    {
      key: "size",
      header: "الحجم",
      cell: (row) => <span className="text-xs text-muted-foreground">{formatFileSize(row.fileSize)}</span>,
      hiddenOnMobile: true,
    },
    {
      key: "status",
      header: "الحالة",
      cell: (row) => <AcademicStatusBadge status={row.status} />,
    },
    {
      key: "actions",
      header: "إجراءات",
      align: "end",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1">
          <IconButton label="عرض التفاصيل" onClick={() => setDetailsRow(row)}>
            <Eye />
          </IconButton>
          {canDownload && row.status === "active" && (
            <IconButton
              label="تنزيل الملف"
              loading={downloadingId === row.id}
              onClick={() => handleDownload(row)}
            >
              <Download />
            </IconButton>
          )}
          {canArchive && row.status === "active" && (
            <IconButton
              label="أرشفة المورد"
              onClick={() => setPendingArchive(row)}
            >
              <Archive />
            </IconButton>
          )}
        </div>
      ),
    },
  ];

  /* ============================ خيارات النموذج المترابطة ============================ */

  const courseOptions = toOptions(
    courses
      .filter((item) => item.universityId === values.universityId)
      .map((item) => ({ id: item.id, name: item.label })),
  );
  const offeringOptions = offerings
    .filter(
      (item) =>
        item.universityId === values.universityId &&
        (values.courseId === "" || item.courseId === values.courseId),
    )
    .map((item) => ({ value: item.id, label: item.label }));
  const majorOptions = toOptions(majors.filter((item) => item.universityId === values.universityId));
  const levelOptions = toOptions(levels.filter((item) => item.majorId === values.majorId));
  const cohortOptions = toOptions(cohorts.filter((item) => item.levelId === values.levelId));
  const sectionOptions = toOptions(sections.filter((item) => item.cohortId === values.cohortId));

  const offeringSelected = values.offeringId !== "";
  const hasResults = sorted.length > 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid w-full gap-3 sm:grid-cols-2 lg:max-w-2xl">
          <div>
            <label htmlFor={`${formId}-search`} className="sr-only">
              بحث
            </label>
            <SearchInput
              id={`${formId}-search`}
              value={query}
              onClear={() => {
                setQuery("");
                setPage(1);
              }}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="ابحث في المكتبة…"
              aria-label="ابحث في المكتبة"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={`${formId}-status`} className="text-xs text-muted-foreground">
              الحالة
            </label>
            <Select
              id={`${formId}-status`}
              placeholder="كل الحالات"
              options={RESOURCE_STATUS_OPTIONS}
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={`${formId}-university`} className="text-xs text-muted-foreground">
              الجامعة
            </label>
            <Select
              id={`${formId}-university`}
              placeholder="كل الجامعات"
              options={toOptions(universities)}
              value={universityFilter}
              onChange={(event) => {
                setUniversityFilter(event.target.value);
                setCourseFilter("");
                setPage(1);
              }}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={`${formId}-course`} className="text-xs text-muted-foreground">
              المقرر
            </label>
            <Select
              id={`${formId}-course`}
              placeholder="كل المقررات"
              options={courseOptions}
              value={courseFilter}
              onChange={(event) => {
                setCourseFilter(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={`${formId}-type`} className="text-xs text-muted-foreground">
              التصنيف
            </label>
            <Select
              id={`${formId}-type`}
              placeholder="كل التصنيفات"
              options={RESOURCE_TYPE_OPTIONS}
              value={typeFilter}
              onChange={(event) => {
                setTypeFilter(event.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor={`${formId}-sort`} className="text-xs text-muted-foreground">
              ترتيب حسب
            </label>
            <div className="flex items-center gap-2">
              <Select
                id={`${formId}-sort`}
                options={[
                  { value: "created", label: "الأحدث" },
                  { value: "title", label: "العنوان" },
                  { value: "size", label: "الحجم" },
                  { value: "type", label: "التصنيف" },
                ]}
                value={sortKey}
                onChange={(event) => setSortKey(event.target.value)}
              />
              <Button
                variant="outline"
                size="icon"
                onClick={() => setSortDir((current) => (current === "asc" ? "desc" : "asc"))}
                aria-label={sortDir === "asc" ? "ترتيب تصاعدي" : "ترتيب تنازلي"}
              >
                {sortDir === "asc" ? "↑" : "↓"}
              </Button>
            </div>
          </div>

          {canCreate && (
            <Button variant="accent" icon={<Plus />} onClick={openCreate}>
              رفع مورد
            </Button>
          )}
        </div>
      </div>

      <p className="text-xs text-muted-foreground" aria-live="polite">
        عدد المواد: {sorted.length} من {rows.length}
      </p>

      <div className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-card">
        <DataTable
          caption="مواد المكتبة الإلكترونية"
          columns={columns}
          rows={pageRows}
          getRowKey={(row) => row.id}
          emptyState={
            <EmptyState
              title={hasResults || rows.length > 0 ? "لا نتائج مطابقة" : "لا توجد مواد"}
              description={
                rows.length > 0
                  ? "جرّب مسح عوامل البحث أو التصفية لعرض جميع المواد."
                  : "ارفع أول مورد (ملف) واربطه بمقرر أو طرح أو نطاق أكاديمي."
              }
            />
          }
        />
      </div>

      {totalPages > 1 && (
        <Pagination
          page={safePage}
          totalPages={totalPages}
          onPageChange={setPage}
          totalItems={sorted.length}
          pageSize={PAGE_SIZE}
        />
      )}

      {/* ============================ نافذة الرفع ============================ */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="رفع مورد إلى المكتبة"
        description="يُخزَّن الملف في حاوية خاصة، ولا يُولَّد رابط عام. التنزيل عبر رابط موقّع قصير العمر."
        size="lg"
        busy={busy}
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={busy}>
              إلغاء
            </Button>
            <Button type="submit" form={formId} variant="accent" loading={busy} icon={<FileUp />}>
              رفع
            </Button>
          </>
        }
      >
        <form id={formId} noValidate onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="الجامعة"
            required
            error={errors.universityId}
            hint="يُحدَّد النطاق الأكاديمي (الكلية/المقرر/الطرح) وفق هذه الجامعة."
          >
            <Select
              name="universityId"
              options={toOptions(universities)}
              placeholder="اختر الجامعة…"
              value={values.universityId}
              onChange={(event) => setValue("universityId", event.target.value)}
            />
          </FormField>

          <FormField label="التصنيف" required error={errors.resourceType}>
            <Select
              name="resourceType"
              options={RESOURCE_TYPE_OPTIONS}
              value={values.resourceType}
              onChange={(event) => setValue("resourceType", event.target.value)}
            />
          </FormField>

          <FormField
            label="عنوان المورد"
            required
            className="sm:col-span-2"
            error={errors.title}
            hint="من ٢ إلى ٢٠٠ حرف."
          >
            <Input
              name="title"
              value={values.title}
              onChange={(event) => setValue("title", event.target.value)}
              placeholder="مثال: ملخّص محاضرات الوحدة الأولى"
            />
          </FormField>

          <FormField
            label="الطرح الأكاديمي (اختياري)"
            error={errors.offeringId}
            hint="عند اختيار طرح يُشتقّ النطاق كاملاً (المقرر/التخصص/المستوى/الدفعة/الشعبة) تلقائياً."
            className="sm:col-span-2"
          >
            <Select
              name="offeringId"
              options={offeringOptions}
              placeholder="دون طرح محدد"
              value={values.offeringId}
              onChange={(event) => setValue("offeringId", event.target.value)}
            />
          </FormField>

          {offeringSelected ? (
            <p className="rounded-[var(--radius-control)] border border-border bg-muted/50 p-3 text-xs text-muted-foreground sm:col-span-2">
              سيُشتقّ نطاق المورد بالكامل من الطرح المختار، ولن تحتاج لتحديد المقرر أو السلسلة الأكاديمية.
            </p>
          ) : (
            <>
              <FormField
                label="المقرر (اختياري)"
                error={errors.courseId}
                hint="ربط المورد بمقرر دون طرح محدد."
                className="sm:col-span-2"
              >
                <Select
                  name="courseId"
                  options={courseOptions}
                  placeholder="دون مقرر محدد"
                  value={values.courseId}
                  onChange={(event) => setValue("courseId", event.target.value)}
                />
              </FormField>

              <FormField label="التخصص (اختياري)" error={errors.majorId}>
                <Select
                  name="majorId"
                  options={majorOptions}
                  placeholder="دون تخصص"
                  value={values.majorId}
                  onChange={(event) => setValue("majorId", event.target.value)}
                />
              </FormField>

              <FormField
                label="المستوى (اختياري)"
                error={errors.levelId}
                hint="يتطلب تحديد التخصص."
              >
                <Select
                  name="levelId"
                  options={levelOptions}
                  placeholder="دون مستوى"
                  disabled={values.majorId === ""}
                  value={values.levelId}
                  onChange={(event) => setValue("levelId", event.target.value)}
                />
              </FormField>

              <FormField
                label="الدفعة (اختياري)"
                error={errors.cohortId}
                hint="يتطلب تحديد المستوى."
              >
                <Select
                  name="cohortId"
                  options={cohortOptions}
                  placeholder="دون دفعة"
                  disabled={values.levelId === ""}
                  value={values.cohortId}
                  onChange={(event) => setValue("cohortId", event.target.value)}
                />
              </FormField>

              <FormField
                label="الشعبة (اختياري)"
                error={errors.sectionId}
                hint="يتطلب تحديد الدفعة."
              >
                <Select
                  name="sectionId"
                  options={sectionOptions}
                  placeholder="دون شعبة"
                  disabled={values.cohortId === ""}
                  value={values.sectionId}
                  onChange={(event) => setValue("sectionId", event.target.value)}
                />
              </FormField>
            </>
          )}

          <FormField
            label="الوصف (اختياري)"
            className="sm:col-span-2"
            error={errors.description}
            hint="حتى ٢٠٠٠ حرف."
          >
            <Textarea
              name="description"
              rows={3}
              value={values.description}
              onChange={(event) => setValue("description", event.target.value)}
              placeholder="وصف موجز لمحتوى المورد."
            />
          </FormField>

          <FormField
            label="الملف"
            required
            className="sm:col-span-2"
            error={errors.file}
            hint="الامتدادات المسموحة: pdf, doc(x), ppt(x), xls(x), txt, csv, rtf, odt/ods/odp, png/jpg/gif/webp, zip — بحد أقصى ٢٠ م.ب. الملفات التنفيذية مرفوضة."
          >
            <Input
              name="file"
              type="file"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </FormField>

          {file && (
            <p className="text-xs text-muted-foreground sm:col-span-2">
              الملف المختار: {file.name} — {formatFileSize(file.size)}
            </p>
          )}
        </form>
      </Modal>

      {/* ============================ نافذة التفاصيل ============================ */}
      <Modal
        open={detailsRow !== null}
        onClose={() => setDetailsRow(null)}
        title="تفاصيل المورد"
        size="md"
        footer={
          <Button variant="outline" onClick={() => setDetailsRow(null)}>
            إغلاق
          </Button>
        }
      >
        {detailsRow && (
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-0.5 sm:col-span-2">
              <dt className="text-xs text-muted-foreground">العنوان</dt>
              <dd className="text-sm font-medium text-foreground">{detailsRow.title}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">التصنيف</dt>
              <dd className="text-sm font-medium text-foreground">
                {resourceTypeLabel(detailsRow.resourceType)}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">الحالة</dt>
              <dd>
                <AcademicStatusBadge status={detailsRow.status} />
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">الجامعة</dt>
              <dd className="text-sm font-medium text-foreground">{detailsRow.universityName}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">المقرر</dt>
              <dd className="text-sm font-medium text-foreground">
                {detailsRow.courseName
                  ? `${detailsRow.courseName} (${detailsRow.courseCode ?? "—"})`
                  : "—"}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5 sm:col-span-2">
              <dt className="text-xs text-muted-foreground">النطاق</dt>
              <dd className="text-sm font-medium text-foreground">{detailsRow.scopeSummary}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">اسم الملف</dt>
              <dd className="text-sm font-medium text-foreground">{detailsRow.fileName ?? "—"}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">الحجم</dt>
              <dd className="text-sm font-medium text-foreground">
                {formatFileSize(detailsRow.fileSize)}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">الرافع</dt>
              <dd className="text-sm font-medium text-foreground">
                {detailsRow.uploadedByName ?? "—"}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">تاريخ الرفع</dt>
              <dd className="text-sm font-medium text-foreground">
                {formatDate(detailsRow.createdAt)}
              </dd>
            </div>
            {detailsRow.description && (
              <div className="flex flex-col gap-0.5 sm:col-span-2">
                <dt className="text-xs text-muted-foreground">الوصف</dt>
                <dd className="text-sm text-foreground">{detailsRow.description}</dd>
              </div>
            )}
          </dl>
        )}
      </Modal>

      {/* ============================ تأكيد الأرشفة ============================ */}
      <ConfirmDialog
        open={pendingArchive !== null}
        onClose={() => setPendingArchive(null)}
        onConfirm={confirmArchive}
        tone="danger"
        busy={busy}
        title="أرشفة المورد"
        description="الأرشفة تغيّر حالة المورد إلى «مؤرشف» وتبقيه في قاعدة البيانات (لا حذف نهائي). لن يظهر للمستخدمين المستهدفين بعدها. هل تريد المتابعة؟"
        confirmLabel="أرشفة"
      />
    </div>
  );
}
