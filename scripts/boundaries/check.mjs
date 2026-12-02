import { findViolations } from './lib.mjs';
import { RULES } from './rules.mjs';
import { findServiceControllerViolations } from './service-controller.mjs';

const violations = [
  ...findViolations(process.cwd(), RULES),
  ...findServiceControllerViolations(process.cwd()),
];

for (const violation of violations) console.error(violation);
if (violations.length > 0) {
  console.error(
    'See docs/wiki/engineering/architecture.md for service rules and web-client.md for web rules.',
  );
  process.exitCode = 1;
} else {
  console.log(`Layer boundaries valid: ${RULES.length} layers checked.`);
}
