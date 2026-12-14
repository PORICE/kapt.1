import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("kapt-skeleton rounded-[10px]", className)}
      {...props}
    />
  )
}

export { Skeleton }
