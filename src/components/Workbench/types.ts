import type { NumericalResult } from '@Numerical';

export type FamilyId =
  | 'root'
  | 'integration'
  | 'differentiation'
  | 'interpolation'
  | 'linearSystems'
  | 'ode';

export interface FieldDefinition {
  name: string;
  label: string;
  defaultValue: string;
  helper?: string;
  placeholder?: string;
  multiline?: boolean;
  wide?: boolean;
  rows?: number;
}

export interface MethodDefinition {
  id: string;
  family: FamilyId;
  label: string;
  description: string;
  fields: FieldDefinition[];
  run: (values: Record<string, string>) => NumericalResult;
}

export interface FamilyDefinition {
  id: FamilyId;
  label: string;
  blurb: string;
}
