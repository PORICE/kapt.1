type Workspace = {id:string; exhibitionId:string; ownerUid:string}
type EventRecord = {workspaceId:string; exhibitionId:string; ownerUid:string}

export function belongsToWorkspace(workspace:Workspace, record:EventRecord) {
  return record.workspaceId===workspace.id && record.exhibitionId===workspace.exhibitionId &&
    record.ownerUid===workspace.ownerUid
}

// Projects carry a brief ID, not a unique event name. Never guess which event owns a project.
export function projectsFor<T extends {briefId:string; exhibitorUid:string}>(
  workspace:Workspace, briefs:readonly (EventRecord & {id:string})[], projects:readonly T[],
) {
  const ids=new Set(briefs.filter(b=>belongsToWorkspace(workspace,b)).map(b=>b.id))
  return projects.filter(p=>p.exhibitorUid===workspace.ownerUid && ids.has(p.briefId))
}
