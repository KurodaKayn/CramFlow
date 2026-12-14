import { useEffect, useState } from "react";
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

// 直接对应 index.css 里 :root 和 .dark 下的 oklch 值
const PALETTE = {
  light: {
    track: "oklch(0.953 0.013 86)",
    arc: "oklch(0.32 0.018 72)",
  },
  dark: {
    track: "oklch(0.28 0.014 75)",
    arc: "oklch(0.88 0.025 85)",
  },
};

function useIsDark(): boolean {
  const [dark, setDark] = useState(() =>
    document.documentElement.classList.contains("dark"),
  );
  useEffect(() => {
    const root = document.documentElement;
    const obs = new MutationObserver(() =>
      setDark(root.classList.contains("dark")),
    );
    obs.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

export function LoadingSpinner({
  size = "md",
  showLabel = false,
}: LoadingSpinnerProps) {
  const { t } = useTranslation();
  const dims = sizes[size];
  const dark = useIsDark();
  const palette = dark ? PALETTE.dark : PALETTE.light;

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
          stroke={palette.track}
          strokeWidth={dims.stroke}
        />
        <circle
          cx="25"
          cy="25"
          r="20"
          fill="none"
          stroke={palette.arc}
          strokeWidth={dims.stroke}
          strokeLinecap="round"
          className="animate-[spinner-track_1.4s_ease-in-out_infinite]"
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
