import * as React from "react"
import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-[14px] text-[#111315] transition-colors outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-[#868E9C] focus-visible:border-[#111315] focus-visible:ring-2 focus-visible:ring-[#111315]/20 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-gray-50 disabled:opacity-50 aria-invalid:border-red-500 aria-invalid:ring-2 aria-invalid:ring-red-500/20 dark:bg-gray-900 dark:border-gray-800 dark:text-white dark:placeholder:text-gray-500",
        className
      )}
      {...props}
    />
  )
}

export { Input }
