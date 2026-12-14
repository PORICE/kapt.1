import * as React from "react"
import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-24 w-full rounded-xl border border-[#E5E7EB] bg-white px-4 py-3 text-[14px] text-[#111315] transition-colors outline-none placeholder:text-[#868E9C] focus-visible:border-[#111315] focus-visible:ring-2 focus-visible:ring-[#111315]/20 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:opacity-50 aria-invalid:border-red-500 aria-invalid:ring-2 aria-invalid:ring-red-500/20 dark:bg-gray-900 dark:border-gray-800 dark:text-white dark:placeholder:text-gray-500",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
