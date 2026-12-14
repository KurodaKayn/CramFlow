import { useTranslation } from "react-i18next";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
}

const sizes = {
  sm: { svg: 18, stroke: 1.8 },
  md: { svg: 28, stroke: 2.2 },
  lg: { svg: 44, stroke: 2.8 },
};

export function LoadingSpinner({
  size = "md",
  showLabel = false,
}: LoadingSpinnerProps) {
  const { t } = useTranslation();
  const dims = sizes[size];

  return (
    <div
      className="inline-flex flex-col items-center justify-center gap-2.5"
      role="status"
      aria-live="polite"
    >
      <svg
        width={dims.svg}
        height={dims.svg}
        viewBox="0 0 50 50"
        className="animate-[spinner-rotate_1.2s_linear_infinite]"
      >
        <circle
          cx="25"
          cy="25"
          r="20"
          fill="none"
          stroke="currentColor"
          className="text-muted"
          strokeWidth={dims.stroke}
        />
        <circle
          cx="25"
          cy="25"
          r="20"
          fill="none"
          stroke="currentColor"
          className="text-primary animate-[spinner-track_1.4s_ease-in-out_infinite]"
          strokeWidth={dims.stroke}
          strokeLinecap="round"
        />
      </svg>
      {showLabel && (
        <span className="text-xs text-muted-foreground">
          {t("common.loading")}
        </span>
      )}
    </div>
  );
}
