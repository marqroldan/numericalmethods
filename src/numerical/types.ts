export interface SummaryItem {
  label: string;
  value: string;
}

export interface NumericalTable {
  title?: string;
  columns: string[];
  rows: Array<Array<string | number>>;
}

export interface NumericalResult {
  summary: SummaryItem[];
  tables?: NumericalTable[];
  notes?: string[];
}

/** Expected, user-facing failure in a numerical routine. */
export class NumericalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NumericalError';
  }
}
