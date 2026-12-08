import { findViolations } from './lib.mjs';
import { RULES } from './rules.mjs';
import {
  findCrossModuleRepositoryViolations,
  findGuardRepositoryViolations,
  findNestRepositoryExports,
  findServiceControllerViolations,
  findServicePersistenceViolations,
  serviceBoundaryInventory,
} from './service-controller.mjs';

const inventory = serviceBoundaryInventory(process.cwd());
const violations = [
  ...findViolations(process.cwd(), RULES),
  ...findServiceControllerViolations(process.cwd()),
  ...findCrossModuleRepositoryViolations(process.cwd()),
  ...findGuardRepositoryViolations(process.cwd()),
  ...findNestRepositoryExports(process.cwd()),
  ...findServicePersistenceViolations(process.cwd()),
];
if (inventory.services === 0 || inventory.controllers === 0 || inventory.moduleFiles === 0) {
  violations.push('Service boundary scan found no services, controllers, or module files.');
}

for (const violation of violations) console.error(violation);
if (violations.length > 0) {
  console.error(
    'See docs/wiki/engineering/architecture.md for service rules and web-client.md for web rules.',
  );
  process.exitCode = 1;
} else {
  console.log(
    `Layer boundaries valid: ${RULES.length} web/package layers; ${inventory.services} services, ${inventory.controllers} controllers and ${inventory.moduleFiles} module files checked.`,
  );
  for (const service of inventory.details) {
    console.log(
      `  ${service.name}: ${service.controllers} controllers, ${service.moduleFiles} module files`,
    );
  }
}
