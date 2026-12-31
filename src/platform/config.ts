export const modules = ['Prepare','Live','Results'] as const
export type Module = typeof modules[number]
export const dashboards = {
  Exhibitor: [
    ['Overview','My Stand','Marketplace','Orders','Finances','Meetings','Team'],
    ['Overview','Leads','Meetings','My Stand','Team'],
    ['Overview','Leads','Meetings','Reports','Finances','Downloads'],
  ],
  Organiser: [
    ['Overview','Exhibitors','Event Management','Partners','Visitors','Finances','Communications'],
    ['Overview','Exhibitors','Visitors','Operations','Communications','Support'],
    ['Overview','Exhibitors','Reports','Finances','Feedback','Downloads'],
  ],
  Partner: [['Overview','Services','Requests','Orders','Finances','Support']],
  Visitor: [['Explore','My Event','Meetings','Saved']],
  Salesperson: [['Overview','New Sale','Customers','Earnings','Support']],
  'Customer Care': [['Overview','Tickets','Users','Knowledge Base','Activity']],
  'Super Admin': [['Overview','Exhibitions','Accounts','Licensing','Commerce','Finances','Support','Reports','Settings']],
} as const
export type Role = keyof typeof dashboards
export function destinations(role:Role, phase:Module) {
  return dashboards[role][modules.indexOf(phase)] ?? dashboards[role][0]
}
