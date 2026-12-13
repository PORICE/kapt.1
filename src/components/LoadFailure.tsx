import {Button} from './ui/button'
export function LoadFailure({error,retry}:{error:string;retry:()=>void}) {
  const message = /permission|denied|unauthor/i.test(error)
    ? 'Check your access to this workspace or contact support.'
    : /offline|network|connect|unavailable/i.test(error)
      ? 'Check your connection, then retry.'
      : 'The data could not be loaded. Retry or contact support if the problem continues.'
  return <div role="alert" className="my-4 rounded-xl border bg-card p-4 text-sm">
    <strong>Unable to load this view</strong>
    <p className="my-2 break-words">{message}</p>
    <Button variant="outline" onClick={retry}>Retry</Button>
  </div>
}
