// Backend entry point: every `function` in manifest.yml points at an export of this file.
export {
  assessRelease,
  getTrace,
  findGapsAction,
  recordImpactAssessment,
} from './backend/actions.js';
