// Backend entry point: every `function` in manifest.yml points at an export of this file.
export {
  assessRelease,
  getTrace,
  findGapsAction,
  recordImpactAssessment,
} from './backend/actions.js';

// Resolver for the TraceGuard page (Reset demo removes TraceGuard's own assessment comments).
export { handler as demoHandler } from './backend/demoReset.js';
