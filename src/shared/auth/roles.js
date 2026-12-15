/** Role keys are the same as in the database table "roles". */
export const ROLES = Object.freeze({
  ADMIN: 'admin',
  SALES_REP: 'sales_rep',
  FINANCE_MANAGER: 'finance_manager',
  ORDER_MANAGER: 'order_manager',
  WAREHOUSE_MANAGER: 'warehouse_manager',
  FLEET_MANAGER: 'fleet_manager',
})

/** The first page each role sees after signing in. */
export const ROLE_HOME = Object.freeze({
  admin: '/admin/dashboard',
  sales_rep: '/sales/dashboard',
  finance_manager: '/finance/dashboard',
  order_manager: '/orders/dashboard',
  warehouse_manager: '/warehouse/dashboard',
  fleet_manager: '/fleet/dashboard',
})

export const ROLE_LABELS = Object.freeze({
  admin: 'Administrator',
  sales_rep: 'Sales Representative',
  finance_manager: 'Finance Manager',
  order_manager: 'Order Manager',
  warehouse_manager: 'Warehouse Manager',
  fleet_manager: 'Fleet Manager',
})

export const homeFor = (role) => ROLE_HOME[role] ?? '/login'
