import type { DataValidation } from 'exceljs'

declare module 'exceljs' {
  interface Worksheet {
    dataValidations: {
      add(range: string, options: DataValidation): void
    }
  }
}
