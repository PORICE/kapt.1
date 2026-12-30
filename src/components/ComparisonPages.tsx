// Expose only destinations already granted by the active dashboard to the local comparison.
export function ComparisonPages({items}:{items:{label:string,active:boolean,onClick:()=>void}[]}) {
  if (!import.meta.env.DEV || window.self===window.top || location.hostname!=='localhost' ||
      !new URLSearchParams(location.search).has('compare')) return null
  return <select hidden data-compare-pages="" value={items.find(item=>item.active)?.label??''}
    onChange={event=>items.find(item=>item.label===event.target.value)?.onClick()}>
    <option value="">Select page</option>
    {items.map(item=><option key={item.label} value={item.label}>{item.label}</option>)}
  </select>
}
