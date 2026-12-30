import { useState } from "react";
import { AnimatePresence, m as motion } from "motion/react";
import { useMotionPreference } from "@/components/motion/useMotionPreference";
import { cn } from "@/lib/utils";

import ayeshaAvatar from "@/assets/images/avatar_ayesha_khan_1797893693507.jpg";
import danielAvatar from "@/assets/images/avatar_daniel_ortiz_1797893693737.jpg";
import saraAvatar from "@/assets/images/avatar_sara_malik_1797893694212.jpg";
import omarAvatar from "@/assets/images/avatar_omar_siddiqui_1797893695181.jpg";
import lenaAvatar from "@/assets/images/avatar_lena_park_1797893694998.jpg";
import raviAvatar from "@/assets/images/avatar_ravi_mehta_1797893696223.jpg";

export interface Person {
  name: string;
  role: string;
  image?: string;
  status: "online" | "away" | "busy";
  statusLabel?: string;
}

const DEFAULTS: Person[] = [
  { name: "Ayesha Khan", role: "Design", status: "online", image: ayeshaAvatar },
  { name: "Daniel Ortiz", role: "Engineering", status: "busy", image: danielAvatar },
  { name: "Sara Malik", role: "Sales", status: "online", image: saraAvatar },
  { name: "Omar Siddiqui", role: "Product", status: "away", image: omarAvatar },
  { name: "Lena Park", role: "Support", status: "online", image: lenaAvatar },
  { name: "Ravi Mehta", role: "Finance", status: "away", image: raviAvatar },
];

const DOT: Record<Person["status"], string> = {
  online: "#22c55e",
  away: "#f59e0b",
  busy: "#ef4444",
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface AvatarPresenceGroupProps {
  people?: Person[];
  max?: number;
  size?: "sm" | "md";
  showSummary?: boolean;
  tooltipSide?: "top" | "bottom" | "right";
  onAvatarClick?: (person: Person, index: number) => void;
  className?: string;
  ringClassName?: string;
  summaryLabel?: string;
}

/**
 * An overlapping avatar stack that fans out on hover or focus, lifts the avatar you point at,
 * and shows its name, role, and presence in a springy tooltip.
 */
export function AvatarPresenceGroup({
  people = DEFAULTS,
  max = 5,
  size = "md",
  showSummary = true,
  tooltipSide = "top",
  onAvatarClick,
  className,
  ringClassName = "ring-background",
  summaryLabel,
}: AvatarPresenceGroupProps) {
  const reducedMotion = useMotionPreference();
  const [spread, setSpread] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const shown = people.slice(0, max);
  const extra = Math.max(0, people.length - shown.length);
  const online = people.filter((p) => p.status === "online").length;

  const isSmall = size === "sm";
  const avatarSizeClass = isSmall ? "size-9" : "size-12";
  const dotSizeClass = isSmall ? "size-3" : "size-3.5";
  const ringWidthClass = isSmall ? "ring-2" : "ring-[3px]";
  const overlapPx = isSmall ? -12 : -16;
  const spreadPx = isSmall ? 4 : 6;
  const liftPx = isSmall ? -4 : -6;
  const tooltipPosClass =
    tooltipSide === "right"
      ? "left-full top-1/2 -translate-y-1/2 ml-2"
      : tooltipSide === "bottom"
        ? `left-1/2 -translate-x-1/2 ${isSmall ? "top-11" : "top-14"}`
        : `left-1/2 -translate-x-1/2 ${isSmall ? "-top-12" : "-top-14"}`;

  const springTransition = reducedMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 420, damping: 28 };

  const tooltipTransition = reducedMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 480, damping: 30 };

  return (
    <div className={cn("record-people flex flex-col items-center gap-3", className)}>
      <div
        role="group"
        aria-label={`${people.length} ${people.length === 1 ? "teammate" : "teammates"}, ${online} online`}
        className="flex items-center"
        onMouseEnter={() => setSpread(true)}
        onMouseLeave={() => {
          setSpread(false);
          setHover(null);
        }}
        onFocus={() => setSpread(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setSpread(false);
            setHover(null);
          }
        }}
      >
        {shown.map((p, i) => {
          const itemKey = `${p.name}-${i}`;
          const imageKey = p.image ? `${itemKey}:${p.image}` : "";
          const showPhoto = Boolean(p.image && !failedImages[imageKey]);
          const statusText = p.statusLabel ?? p.status;

          return (
            <motion.button
              key={itemKey}
              type="button"
              className={cn(
                "relative rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring",
                onAvatarClick ? "cursor-pointer" : "cursor-default"
              )}
              style={{ zIndex: hover === i ? 50 : shown.length - i }}
              animate={{
                marginLeft: i === 0 ? 0 : spread ? spreadPx : overlapPx,
                y: hover === i && !reducedMotion ? liftPx : 0,
                scale: hover === i && !reducedMotion ? 1.12 : 1,
              }}
              transition={springTransition}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onClick={onAvatarClick ? () => onAvatarClick(p, i) : undefined}
              aria-label={`${p.name}, ${p.role}, ${statusText}`}
            >
              {showPhoto ? (
                <img
                  src={p.image}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedImages((prev) =>
                      prev[imageKey] ? prev : { ...prev, [imageKey]: true }
                    )
                  }
                  className={cn(
                    avatarSizeClass,
                    "rounded-full object-cover",
                    ringWidthClass,
                    ringClassName
                  )}
                />
              ) : (
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid place-items-center rounded-full bg-secondary font-semibold text-foreground",
                    avatarSizeClass,
                    isSmall ? "text-xs" : "text-sm",
                    ringWidthClass,
                    ringClassName
                  )}
                >
                  {getInitials(p.name)}
                </span>
              )}

              <span
                aria-hidden="true"
                className={cn(
                  "absolute right-0 bottom-0 rounded-full ring-2",
                  dotSizeClass,
                  ringClassName
                )}
                style={{ backgroundColor: DOT[p.status] }}
              >
                {p.status === "online" && !reducedMotion && (
                  <span
                    className="absolute inset-0 rounded-full motion-safe:animate-ping"
                    style={{ backgroundColor: DOT[p.status], opacity: 0.6 }}
                  />
                )}
              </span>

              <AnimatePresence>
                {hover === i && (
                  <motion.span
                    initial={
                      reducedMotion
                        ? { opacity: 1 }
                        : tooltipSide === "right"
                          ? { opacity: 0, x: -8, scale: 0.85 }
                          : { opacity: 0, y: tooltipSide === "bottom" ? -8 : 8, scale: 0.85 }
                    }
                    animate={reducedMotion ? { opacity: 1 } : { opacity: 1, x: 0, y: 0, scale: 1 }}
                    exit={
                      reducedMotion
                        ? { opacity: 0 }
                        : tooltipSide === "right"
                          ? { opacity: 0, x: -4, scale: 0.9 }
                          : { opacity: 0, y: tooltipSide === "bottom" ? -4 : 4, scale: 0.9 }
                    }
                    transition={tooltipTransition}
                    className={cn(
                      "pointer-events-none absolute z-[60] whitespace-nowrap rounded-lg border border-border bg-popover px-3 py-2 text-center text-popover-foreground shadow-md",
                      tooltipPosClass
                    )}
                  >
                    <span className="block text-xs font-semibold leading-tight">{p.name}</span>
                    <span className="mt-1 flex items-center justify-center gap-1 text-[11px] leading-tight text-muted-foreground">
                      <span
                        className="inline-block size-1.5 rounded-full"
                        style={{ backgroundColor: DOT[p.status] }}
                      />
                      <span>
                        {p.role} · {statusText}
                      </span>
                    </span>
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          );
        })}

        {extra > 0 && (
          <motion.span
            aria-label={`${extra} more team ${extra === 1 ? "member" : "members"}`}
            className={cn(
              "relative z-0 grid place-items-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground",
              avatarSizeClass,
              ringWidthClass,
              ringClassName
            )}
            animate={{ marginLeft: spread ? spreadPx : overlapPx }}
            transition={springTransition}
          >
            +{extra}
          </motion.span>
        )}
      </div>

      {showSummary && (
        <p className="text-xs text-muted-foreground">
          {summaryLabel ?? `${online} online · ${people.length} in this workspace`}
        </p>
      )}
    </div>
  );
}

export default AvatarPresenceGroup;
