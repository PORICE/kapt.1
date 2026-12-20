import {useState} from 'react'
import {GlassActionButton,GlassBadge,GlassButtonGroup,GlassButtonGroupItem,GlassSlideToConfirm} from '../../vendor/liquid-glass'
import {GlassMenu,GlassMenuContent,GlassMenuTrigger,GlassMenuItem} from '../../vendor/liquid-glass/glass-menu'
import {GlassDropdownMenu,GlassDropdownMenuContent,GlassDropdownMenuTrigger,GlassDropdownMenuItem} from '../../vendor/liquid-glass/glass-dropdown-menu'
import {GlassDialog,GlassDialogTrigger,GlassDialogContent,GlassDialogTitle,GlassDialogDescription,GlassDialogFooter,GlassDialogClose} from '../../vendor/liquid-glass/glass-dialog'
import {GlassDateReel} from '../../vendor/liquid-glass/glass-date-reel'
import {RangeSlider} from '../../vendor/liquid-glass/controls/RangeSlider'
import {GlassToaster,toast} from '../../vendor/liquid-glass/glass-toast'
import {sweepFrom,sweepPage} from '../../vendor/liquid-glass/glass-sweep'

export default function GlassControls(){
  const [capacity,setCapacity]=useState(50)
  const [day,setDay]=useState(1)
  const [room,setRoom]=useState('Hall A')
  return <div className="grid gap-4">
    <div className="flex flex-wrap items-center gap-4">
      <GlassBadge speed={0} dotColor="transparent" className="w-16 bg-primary text-primary-foreground">Preview</GlassBadge>
      <GlassButtonGroup aria-label="Event day">
        <GlassButtonGroupItem disabled={day===1} onClick={()=>setDay(day-1)}>Previous</GlassButtonGroupItem>
        <GlassButtonGroupItem disabled={day===3} onClick={()=>setDay(day+1)}>Next</GlassButtonGroupItem>
      </GlassButtonGroup>
      <output>Day {day} of 3</output>
      <GlassDropdownMenu>
        <GlassDropdownMenuTrigger>{room}</GlassDropdownMenuTrigger>
        <GlassDropdownMenuContent>{['Hall A','Hall B'].map(hall=>
          <GlassDropdownMenuItem key={hall} onSelect={()=>setRoom(hall)}>{hall}</GlassDropdownMenuItem>)}</GlassDropdownMenuContent>
      </GlassDropdownMenu>
      <GlassMenu>
        <GlassMenuTrigger>Jump to</GlassMenuTrigger>
        <GlassMenuContent>{['Foundations','Controls','Forms'].map(id=>
          <GlassMenuItem key={id} onSelect={()=>document.getElementById(id.toLowerCase())?.scrollIntoView()}>{id}</GlassMenuItem>)}</GlassMenuContent>
      </GlassMenu>
    </div>
    <div className="grid gap-4 md:grid-cols-2">
      <RangeSlider label="Stand capacity" value={capacity} onChange={setCapacity}/>
      <div className="overflow-x-auto"><GlassDateReel intro={false} aria-label="Visit date" defaultValue="2027-04-14" mode="date"/></div>
    </div>
    <div className="flex flex-wrap items-center gap-4">
      <GlassDialog>
        <GlassDialogTrigger className="min-h-11">Review visit</GlassDialogTrigger>
        <GlassDialogContent>
          <GlassDialogTitle>Day {day} · {room}</GlassDialogTitle>
          <GlassDialogDescription>Stand capacity of {capacity} visitors. This preview does not make a reservation.</GlassDialogDescription>
          <GlassDialogFooter><GlassDialogClose>Close</GlassDialogClose></GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>
      <GlassActionButton className="bg-primary text-primary-foreground" successLabel="Saved" onAction={async()=>{toast('Preview saved')}}>Save preview</GlassActionButton>
      <GlassSlideToConfirm className="max-w-64" resetAfter={1300} successLabel="Confirmed" onConfirm={async()=>{toast('Preview confirmed')}}>Slide to confirm</GlassSlideToConfirm>
      <button className="outline-pill" onClick={event=>sweepPage({...sweepFrom(event.currentTarget),work:Promise.resolve(),change:()=>toast('Transition preview')})}>Preview sweep</button>
    </div>
    <GlassToaster gather={false} title="Preview notifications"/>
  </div>
}
