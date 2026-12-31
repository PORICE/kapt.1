// Confirmed gross profit is entered in USD. Keep missing and zero distinct.
export function parseProfit(value:string):number|null {
  const raw=value.trim()
  if(!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(raw))return null
  const [whole,fraction='']=raw.split('.')
  const cents=Number(whole+fraction.padEnd(2,'0'))
  return Number.isSafeInteger(cents)&&cents<=2**52-1?cents/100:null
}

export function roiPending(profit:number|null) {
  return profit===null?'Awaiting confirmed gross profit':'Awaiting expenditure'
}

export function estimatedPipeline(leads:ReadonlyArray<{estimatedValue?:number}>) {
  return leads.reduce((sum,{estimatedValue:value})=>sum+(typeof value==='number'&&Number.isFinite(value)&&value>0?value:0),0)
}

export function realisedReturn(profit:number|null,cost:number) {
  if(profit===null||!Number.isFinite(profit)||profit<0||!Number.isFinite(cost)||cost<=0)return null
  return (profit-cost)/cost*100
}
