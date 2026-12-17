import { Link } from "react-router-dom";
import { cn } from "../../lib/utils";

type LogoVariant = "auto" | "dark";
type LogoLayout = "full" | "compact";

// Intrinsic sizes of the exported lockups (transparent PNGs in /brand):
// full = RCB + MOTORS + tagline, compact = RCB + MOTORS + rules only.
const DIMENSIONS: Record<LogoLayout, { width: number; height: number }> = {
  full: { width: 1000, height: 318 },
  compact: { width: 1000, height: 268 }
};

function srcFor(variant: "dark" | "light", layout: LogoLayout): string {
  if (layout === "compact") {
    return variant === "dark" ? "/brand/logo-on-dark-compact.png" : "/brand/logo-on-light-compact.png";
  }
  return variant === "dark" ? "/brand/logo-on-dark.png" : "/brand/logo-on-light.png";
}

/**
 * Theme-aware brand lockup. Both assets are rendered and swapped with CSS so
 * there is no flash of the wrong logo on first paint. Sizes are explicit to
 * prevent layout shift. Use `layout="compact"` where vertical space is tight
 * (navbar, admin sidebar); the default full lockup includes the tagline and
 * suits the footer, preloader, admin login and 404 page.
 */
export function Logo({
  className,
  onNavigate,
  variant = "auto",
  layout = "full",
  heightClass = "h-9"
}: {
  className?: string;
  onNavigate?: () => void;
  variant?: LogoVariant;
  layout?: LogoLayout;
  heightClass?: string;
}) {
  const { width, height } = DIMENSIONS[layout];
  return (
    <Link
      to="/"
      onClick={onNavigate}
      aria-label="RCB Motors — home"
      className={cn("group inline-flex shrink-0 items-center", className)}
    >
      {variant === "dark" ? (
        <img
          src={srcFor("dark", layout)}
          alt="RCB Motors"
          width={width}
          height={height}
          className={cn(heightClass, "w-auto shrink-0")}
        />
      ) : (
        <>
          <img
            src={srcFor("light", layout)}
            alt="RCB Motors"
            width={width}
            height={height}
            className={cn(heightClass, "w-auto shrink-0 dark:hidden")}
          />
          <img
            src={srcFor("dark", layout)}
            alt="RCB Motors"
            width={width}
            height={height}
            className={cn(heightClass, "hidden w-auto shrink-0 dark:block")}
          />
        </>
      )}
    </Link>
  );
}
