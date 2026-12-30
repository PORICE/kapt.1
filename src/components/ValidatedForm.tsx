import React, {createContext, useContext, useState} from 'react'

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
type Issue = {label:string; message:string}
type Issues = Record<string, Issue>
const Errors = createContext<Issues>({})

function isControl(element:EventTarget): element is Control {
  return element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement
}

function problem(field:Control): Issue | undefined {
  if (!field.willValidate) return
  const label = field.labels?.[0]?.textContent?.replace(/\s*\*$/, '').trim() || 'Field'
  const validity = field.validity
  const text = field.value.trim()
  let message = ''
  if (validity.badInput) message = 'Enter a number.'
  else if (validity.valueMissing || (field.required && !text)) message = 'Fill in this field.'
  else if (field instanceof HTMLInputElement && validity.typeMismatch && field.type==='email') message = 'Use a complete email address, such as team@example.com.'
  else if ('minLength' in field && text && text.length < field.minLength) message = 'Enter at least ' + field.minLength + ' characters.'
  else if (field instanceof HTMLInputElement && validity.rangeUnderflow) message = 'Enter at least ' + field.min + '.'
  else if (field instanceof HTMLInputElement && validity.rangeOverflow) message = 'Enter no more than ' + field.max + '.'
  else if (field instanceof HTMLInputElement && validity.stepMismatch) message = 'Use no more than two decimal places.'
  else if (validity.patternMismatch && field.title) message = field.title
  else if (!validity.valid) message = field.validationMessage
  return message ? {label,message} : undefined
}

export function FormErrorSummary({ errors }: { errors: Issues }) {
  const entries = Object.entries(errors);
  if (entries.length === 0) return null;

  return (
    <div role="alert" className="col-span-full rounded-xl bg-danger-soft p-4 text-sm text-foreground">
      <p className="font-medium">Check the following fields</p>
      <ul>
        {entries.map(([id, issue]) => (
          <li key={id}>
            <button type="button" className="min-h-11 text-left underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
              onClick={() => document.getElementById(id)?.focus()}>
              {issue.label} — {issue.message}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ValidatedForm({children,onSubmit,...props}:React.ComponentProps<'form'>) {
  const pointerSubmit=React.useRef(false)
  const [errors,setErrors]=useState<Issues>({})
  const [submitted,setSubmitted]=useState(false)
  function check(field:Control) {
    const issue=problem(field)
    setErrors(previous=>{
      const next={...previous}
      if (issue) next[field.id]=issue
      else delete next[field.id]
      return next
    })
  }
  return <Errors.Provider value={errors}>
    <form {...props} noValidate onPointerDownCapture={event=>{
      pointerSubmit.current=event.target instanceof Element && Boolean(event.target.closest('button[type=submit]'))
    }} onPointerCancel={()=>{pointerSubmit.current=false}} onKeyDownCapture={()=>{pointerSubmit.current=false}} onClick={event=>{
      if(event.target instanceof Element && event.target.closest('[data-discard-draft]')){
        setErrors({})
        setSubmitted(false)
      }
    }} onBlur={event=>{
      // A new inline error could move the submit button between pointer down and click.
      if(pointerSubmit.current && event.relatedTarget instanceof HTMLButtonElement && event.relatedTarget.type==='submit'){
        pointerSubmit.current=false
        return
      }
      if(isControl(event.target) && event.target.id) check(event.target)
    }} onChange={event=>{
      if(isControl(event.target) && (submitted || errors[event.target.id])) check(event.target)
    }} onSubmit={event=>{
      const issues:Issues={}
      let first:Control | undefined
      for(const field of Array.from(event.currentTarget.elements)){
        if(!isControl(field)) continue
        const issue=problem(field)
        if(issue){
          if(!field.id){event.preventDefault();field.reportValidity();return}
          first ??= field
          issues[field.id]=issue
        }
      }
      setErrors(issues)
      setSubmitted(Boolean(first))
      if(first){
        event.preventDefault()
        const target=first
        requestAnimationFrame(()=>target.focus())
      }else onSubmit?.(event)
    }}>
      {submitted && <FormErrorSummary errors={errors} />}
      {children}
    </form>
  </Errors.Provider>
}

export function FormField({label,hint,children}:{label:string;hint?:string;children:React.ReactElement<React.AriaAttributes & {id?:string;required?:boolean}>}){
  const id=children.props.id!
  const issue=useContext(Errors)[id]
  return <div className="space-y-1">
    <label htmlFor={id} className="block text-sm font-medium text-foreground">{label}{children.props.required && <span aria-hidden="true" className="text-danger"> *</span>}</label>
    {React.cloneElement(children,{
      'aria-invalid':issue ? true : undefined,
      'aria-describedby':issue || hint ? id+'-feedback' : undefined,
    })}
    {(issue || hint) && <p id={id+'-feedback'} className={issue?'text-sm text-danger':'text-sm text-muted-foreground'}>{issue?.message ?? hint}</p>}
  </div>
}
