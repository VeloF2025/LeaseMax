import { setupServer } from 'msw/node';
import { authHandlers } from './handlers/auth';
import { propertyHandlers } from './handlers/properties';
import { leaseHandlers } from './handlers/leases';
import { maintenanceHandlers } from './handlers/maintenance';
import { userHandlers } from './handlers/users';
import { communicationHandlers } from './handlers/communications';
import { financialHandlers } from './handlers/financial';
import { analyticsHandlers } from './handlers/analytics';

// Setup MSW server with all handlers
export const server = setupServer(
  ...authHandlers,
  ...propertyHandlers,
  ...leaseHandlers,
  ...maintenanceHandlers,
  ...userHandlers,
  ...communicationHandlers,
  ...financialHandlers,
  ...analyticsHandlers
);