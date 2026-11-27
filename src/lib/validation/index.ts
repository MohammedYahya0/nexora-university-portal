/**
 * طبقة التحقق (Validation) — المرحلة الثانية.
 */

export type { FieldErrors, ValidationResult } from "./result";
export {
  UUID_RE,
  isUuid,
  isBoundedText,
  isIsoDate,
  isPositiveInt,
  trimOrNull,
  isOrderedRange,
  ok,
  fail,
} from "./result";

export type {
  UniversityInput,
  CollegeInput,
  DepartmentInput,
  MajorInput,
  LevelInput,
  CohortInput,
  SectionInput,
  AcademicYearInput,
  SemesterInput,
} from "./academic";
export {
  validateUniversityInput,
  validateCollegeInput,
  validateDepartmentInput,
  validateMajorInput,
  validateLevelInput,
  validateCohortInput,
  validateSectionInput,
  validateAcademicYearInput,
  validateSemesterInput,
} from "./academic";

export type {
  ProfileInput,
  StudentNumberInput,
  EnrollmentInput,
  DatedInput,
} from "./people";
export {
  validateProfileInput,
  validateStudentNumber,
  validateEnrollmentInput,
  validateDatedInput,
} from "./people";

export type {
  ScopeInput,
  RoleAssignmentInput,
  DelegateAssignmentInput,
} from "./access";
export {
  validateScopeChain,
  validateRoleAssignmentInput,
  validateDelegateAssignmentInput,
} from "./access";
