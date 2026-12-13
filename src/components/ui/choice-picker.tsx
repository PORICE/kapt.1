import { useState } from 'react'
import { Check, ChevronsUpDown } from 'lucide-react'
import { Button } from './button'
import { Command, CommandInput, CommandList, CommandEmpty, CommandItem } from './command'
import { Popover, PopoverContent, PopoverTrigger } from './popover'

type Choice = { value: string, label: string }
export function ChoicePicker({ id, label, options, value, onChange }: {
  id?: string
  label: string
  options: Choice[]
  value: string
  onChange: (value: string) => void
}) {
  const [open, setOpen] = useState(false)
  const selected = options.find(option => option.value === value)
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <Button id={id} variant="outline" aria-label={label + ': ' + (selected?.label ?? 'None')}
        className="min-w-0 max-w-full justify-between border-border sm:max-w-[320px]">
        <span className="truncate">{selected?.label || label}</span><ChevronsUpDown aria-hidden />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="start" className="w-[min(92vw,352px)] p-1">
      <Command label={label}>
        <CommandInput aria-label={'Search ' + label} placeholder="Search…" />
        <CommandList className="max-h-[min(320px,55dvh)]">
          <CommandEmpty>No matches</CommandEmpty>
          {options.map(option => <CommandItem className="min-h-11" key={option.value}
            value={option.value} keywords={[option.label]} onSelect={() => {
              onChange(option.value)
              setOpen(false)
            }}>
            {option.label}{value === option.value && <Check className="ml-auto" aria-hidden />}
          </CommandItem>)}
        </CommandList>
      </Command>
    </PopoverContent>
  </Popover>
}
