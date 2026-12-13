import { Indicator } from '@/components/motion/Indicator'
import { useState } from 'react'
import { LazyMotion, domAnimation, m, useReducedMotion, useMotionValue, useTransform, animate } from 'motion/react'
import { useEffect } from 'react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogTrigger, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { toast } from 'sonner'

function SampleCount() {
  const reduced = useReducedMotion()
  const value = useMotionValue(reduced ? 45_000 : 0)
  const formatted = useTransform(value, n => Math.round(n).toLocaleString('en-GB'))
  useEffect(() => {
    if (reduced) { value.set(45000); return }
    const controls = animate(value, 45000, {duration:0.28, ease:'easeOut'})
    return () => controls.stop()
  }, [value, reduced])
  return <span className="text-2xl font-semibold tabular-nums" aria-label="KES 45,000">KES <m.span aria-hidden>{formatted}</m.span></span>
}

export default function ComponentLab() {
  const reduced = useReducedMotion()
  const [tab, setTab] = useState("actions")
  const [busy, setBusy] = useState(false)
  return <LazyMotion features={domAnimation}>
    <m.section initial={reduced ? false : {opacity:0,y:4}} animate={{opacity:1,y:0}} transition={{duration:0.18}}
      className="space-y-4 rounded-[20px] border border-border bg-card p-4 sm:p-6">
      <h2 className="text-xl font-semibold">Component preview</h2>
      <p className="text-sm text-muted-foreground">Try these sample controls without changing any records.</p>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger className="min-h-11 isolate data-active:bg-transparent data-active:shadow-none" value="actions">{tab === "actions" && <Indicator group="lab" className="bg-background shadow-sm" />}Actions</TabsTrigger>
          <TabsTrigger className="min-h-11 isolate data-active:bg-transparent data-active:shadow-none" value="feedback">{tab === "feedback" && <Indicator group="lab" className="bg-background shadow-sm" />}Feedback</TabsTrigger>
        </TabsList>
        <TabsContent value="actions" className="space-y-4 py-4">
          <div className="flex flex-wrap gap-2">
            {(['default','secondary','outline','ghost','destructive','link'] as const).map(variant =>
              <Button key={variant} variant={variant} className="capitalize" onClick={()=>toast.info('Sample action: '+variant)}>{variant}</Button>)}
          </div>
          <Field className="max-w-sm"><FieldLabel htmlFor="preview-input">Service</FieldLabel><Input id="preview-input" placeholder="Stand photography" /></Field>
          <label className="flex min-h-11 items-center gap-2 text-sm"><Switch checked={busy} onCheckedChange={setBusy}/>Preview loading</label>
          <Button loading={busy} onClick={()=>toast.success('Sample quote sent')}>{busy?'Sending…':'Send sample quote'}</Button>
        </TabsContent>
        <TabsContent value="feedback" className="flex flex-wrap items-center gap-4 py-4">
          <SampleCount />
          <Dialog>
            <DialogTrigger asChild><Button variant="outline">Open example dialog</Button></DialogTrigger>
            <DialogContent><DialogTitle>Quote preview</DialogTitle><DialogDescription>Sample only. No request will be sent.</DialogDescription></DialogContent>
          </Dialog>
        </TabsContent>
      </Tabs>
    </m.section>
  </LazyMotion>
}
