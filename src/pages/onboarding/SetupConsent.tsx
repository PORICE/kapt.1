import {useState} from 'react'
import {Drawer} from '../../design-system/components/Primitives'
import {LegalDocumentView} from '../../components/LegalDocumentView'
import type {LegalDocument} from '../../content/legalDocuments'
export function SetupConsent({docs,consent,accept}:{docs:LegalDocument[];consent:boolean;accept:(b:boolean)=>void}){
 const [doc,show]=useState<LegalDocument>()
 return <>
  <div className="ex-tools">{docs.map(x=><button type="button" key={x.title} onClick={()=>show(x)}>{x.title}</button>)}</div>
  <label className="ex-check"><input type="checkbox" checked={consent} onChange={e=>accept(e.target.checked)}/>I agree to the Terms of Service and Privacy Policy and confirm I am authorised to represent this organisation.</label>
  {doc&&<Drawer open onClose={()=>show(undefined)} title={doc.title} ariaLabel={doc.title}><div className="h-full overflow-y-auto p-6"><LegalDocumentView document={doc}/></div></Drawer>}
 </>
}
