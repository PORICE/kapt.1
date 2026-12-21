import { GlassAccordion, GlassAccordionItem, GlassAccordionTrigger, GlassAccordionContent } from '../../vendor/liquid-glass/glass-accordion'
import { useGlass } from '@/design-system/Glass'
import { PulsePlot } from './ui/pulse-metric-stats'

export default function FunnelComparison({ stages }: {stages: {label:string, valueLabel:string}[]}) {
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
      <PulsePlot title="Exhibitor counts by stage" baseline={0} labels={false}
        points={data.map(row=>({label:row.stage,value:row.count,display:row.count.toLocaleString('en-GB')}))}/>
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
