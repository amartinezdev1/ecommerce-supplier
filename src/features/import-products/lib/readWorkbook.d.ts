export type Workbook = { sheets: { name: string; rows: string[][]; images: Record<number, { bytes: Blob; type: string }> }[] };
/** Lee un .xlsx (con fotos incrustadas por fila) o un .csv. */
export function readWorkbook(file: File): Promise<Workbook>;
