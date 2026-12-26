import type { PosState } from '../types/pos';

/**
 * Clean, zero-demo initial state.
 * The owner creates their restaurant profile, tables, staff PINs,
 * and menu items from scratch during first-time Signup / Setup.
 */
export const EMPTY_STATE: PosState = {
  isInitialized: false,
  settings: {
    name: '',
    tagline: '',
    address: '',
    phone: '',
    gstin: '',
    defaultGstPercent: 5,
    soundAlertsEnabled: true,
  },
  profiles: [],
  tables: [],
  categories: [],
  menuItems: [],
  customers: [],
  orders: [],
  kots: [],
  nextKotNumber: 1,
  nextOrderNumber: 1,
};
