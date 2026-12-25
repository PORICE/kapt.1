"use client"

import * as React from "react"
import { BarChart, XAxis } from "recharts"
import { TrendingUpIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Bar3D,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { cn } from "@/lib/utils"

export interface Chart3DDatum {
  label: string
  value: number
}

export function Chart3D({
  title,
  description,
  badge,
  data,
  dataKey = "value",
  labelKey = "label",
  config,
  year,
  action,
  footer,
  className,
  formatValue = (value) => Number(value).toLocaleString(),
}: {
  title: string
  description?: string
  badge?: string
  data: Record<string, unknown>[]
  dataKey?: string
  labelKey?: string
  config?: ChartConfig
  year?: string | number
  action?: React.ReactNode
  footer?: React.ReactNode
  className?: string
  formatValue?: (value: unknown) => string
}) {
  const key = dataKey || "value"
  const chartConfig: ChartConfig = config ?? {
    [key]: {
      label: key[0].toUpperCase() + key.slice(1),
      color: "var(--chart-1)",
    },
  }
  const colorVar = `var(--color-${key}, var(--chart-1))`

  return (
    <Card className={cn("w-full", className)}>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex flex-wrap items-center gap-2">
            {title}
            {badge && (
              <Badge variant="secondary" className="ml-2 text-success">
                <TrendingUpIcon aria-hidden="true" />
                {badge}
              </Badge>
            )}
          </CardTitle>
          {action}
        </div>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="aspect-[16/8]">
          <BarChart
            accessibilityLayer
            data={data}
            margin={{ top: 40, right: 16, bottom: 8, left: 8 }}
            barCategoryGap="20%"
          >
            <XAxis
              dataKey={labelKey}
              tickLine={false}
              axisLine={false}
              tickMargin={12}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  indicator="dot"
                  className="min-w-40 gap-2"
                  labelFormatter={(value) => (
                    <div className="mb-2 flex flex-col gap-2 border-b border-border/50 pb-2">
                      <span className="text-xs font-medium">
                        {year ? `${value} ${year}` : value}
                      </span>
                    </div>
                  )}
                  formatter={(value, name) => (
                    <div className="flex w-full items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div
                          className="h-2.5 w-2.5 shrink-0 rounded-xs"
                          style={{ backgroundColor: colorVar }}
                        />
                        <span className="text-muted-foreground">
                          {chartConfig[name as keyof typeof chartConfig]?.label || name}
                        </span>
                      </div>
                      <span className="font-semibold text-foreground">
                        {formatValue(value)}
                      </span>
                    </div>
                  )}
                />
              }
            />
            <Bar3D dataKey={key} barColor={colorVar} />
          </BarChart>
        </ChartContainer>
        {footer}
      </CardContent>
    </Card>
  )
}
