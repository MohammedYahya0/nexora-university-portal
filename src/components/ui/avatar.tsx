import { cn } from "@/lib/utils";

export type AvatarSize = "sm" | "md" | "lg";

const sizeClasses: Record<AvatarSize, string> = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-14 text-lg",
};

export interface AvatarProps {
  /** الاسم الكامل — يُستخرج منه الأحرف الأولى */
  name: string;
  size?: AvatarSize;
  className?: string;
  /** صورة اختيارية؛ عند غيابها تُعرض الأحرف الأولى */
  src?: string;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "؟";
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0].charAt(0)}${parts[1].charAt(0)}`;
}

export function Avatar({ name, size = "md", className, src }: AvatarProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full border border-border bg-primary-50 font-semibold text-primary-700 dark:bg-primary-900 dark:text-primary-100",
        sizeClasses[size],
        className,
      )}
      aria-hidden={src ? undefined : "true"}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className="size-full object-cover" />
      ) : (
        initialsOf(name)
      )}
    </span>
  );
}
