import { GlassAccordion, GlassAccordionItem, GlassAccordionTrigger, GlassAccordionContent } from '../../vendor/liquid-glass/glass-accordion'
import { useGlass } from '@/design-system/Glass'
import { Bar, BarChart, XAxis, YAxis, CartesianGrid } from 'recharts'
import { useReducedMotion } from 'motion/react'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'

export default function FunnelComparison({ stages }: {stages: {label:string, valueLabel:string}[]}) {
  const reduced = useReducedMotion()
  const data = stages.map(stage => ({stage:stage.label, count:Number(stage.valueLabel.replaceAll(',', ''))}))
  const glass = useGlass()
  const counts = (
        <div className="kapt-table"><table role="table" className="w-full text-left"><thead><tr><th>Stage</th><th>Exhibitors</th></tr></thead>
          <tbody>{data.map(row => <tr key={row.stage}><th scope="row">{row.stage}</th><td data-field="Exhibitors">{row.count.toLocaleString('en-GB')}</td></tr>)}</tbody>
        </table></div>
  )
  return (
    <figure className="kapt-card bg-card kapt-pad">
      <figcaption className="mb-4 font-display text-base font-semibold">Exhibitor counts by stage</figcaption>
      <ChartContainer config={{count:{label:'Exhibitors', color:'var(--chart-1)'}}} className="aspect-auto h-[260px] w-full text-sm">
        <BarChart accessibilityLayer data={data} layout="vertical" margin={{right:24}}>
          <CartesianGrid horizontal={false} />
          <XAxis type="number" allowDecimals={false} />
          <YAxis type="category" dataKey="stage" width={108} tickLine={false} axisLine={false} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Bar dataKey="count" fill="var(--color-count)" radius={[0,6,6,0]} isAnimationActive={!reduced} animationDuration={260} />
        </BarChart>
      </ChartContainer>
      {glass ? <GlassAccordion variant="tiles">
        <GlassAccordionItem value="counts">
          <GlassAccordionTrigger>View exact counts</GlassAccordionTrigger>
          <GlassAccordionContent>{counts}</GlassAccordionContent>
        </GlassAccordionItem>
      </GlassAccordion> : <details className="mt-4 text-sm">
        <summary className="cursor-pointer py-4 font-medium">View exact counts</summary>
        {counts}
      </details>}
    </figure>
  )
}
