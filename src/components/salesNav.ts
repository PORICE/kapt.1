export const salesPages = [
  'Sales overview',
  'Sales agents',
  'Exhibitions & maps',
  'Sales teams',
  'Direct exhibitors',
  'Exhibition assignments',
  'Transactions',
  'Cash reconciliation',
  'Commissions',
  'Payout requests',
  'Sales targets',
  'Sales leaderboard',
  'Discounts & promotions',
  'Sales reports',
  'Sales settings',
]
export const salesPath = (page: string) =>
  '#sales/' + page.toLowerCase().replaceAll(' ', '-').replace('&', 'and')
