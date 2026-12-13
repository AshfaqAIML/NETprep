/**
 * Spreadsheet interchange for the question bank (Prompt 9).
 *
 * Two dependency-free formats cover the "CSV for supported simple question
 * fields" and "Excel import/export" requirements:
 *
 *  - CSV: an RFC-4180-style parser and serialiser for the simple-field
 *    subset of a question (stem, options, key, explanation, classification).
 *    The comprehensive interchange format remains the versioned JSON
 *    document (see interchange.ts); CSV is the convenience lane.
 *  - Excel: import accepts CSV (which every spreadsheet editor opens and
 *    saves); export additionally produces SpreadsheetML 2003 (.xls), a pure
 *    XML format that Excel renders natively, so no binary zip/XLSX writer is
 *    needed and the output stays deterministic and diffable.
 *
 * Both lanes convert to/from InterchangeQuestion objects, so validation,
 * duplicate detection and revision snapshots behave exactly as in the JSON
 * pipeline.
 */

import type { InterchangeQuestion } from './interchange'

// ---------------------------------------------------------------------------
// Column contract
// ---------------------------------------------------------------------------

/** The fixed column order of the simple-field spreadsheet contract. */
export const SPREADSHEET_COLUMNS = [
  'questionCode',
  'questionText',
  'optionA',
  'optionB',
  'optionC',
  'optionD',
  'correctAnswer',
  'explanation',
  'difficulty',
  'responseType',
  'presentationType',
  'paper',
  'syllabusUnit',
  'tags',
] as const

export type SpreadsheetColumn = (typeof SPREADSHEET_COLUMNS)[number]

export class SpreadsheetError extends Error {
  readonly row: number
  constructor(row: number, message: string) {
    super(`row ${row}: ${message}`)
    this.name = 'SpreadsheetError'
    this.row = row
  }
}

// ---------------------------------------------------------------------------
// CSV — parse
// ---------------------------------------------------------------------------

/**
 * Parse RFC-4180-style CSV text into rows of fields. Handles quoted fields,
 * escaped double quotes, commas and newlines inside quotes, and CRLF/CR/LF
 * line endings.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let field = ''
  let row: string[] = []
  let inQuotes = false

  const pushField = () => {
    row.push(field)
    field = ''
  }
  const pushRow = () => {
    pushField()
    if (row.length > 1 || row[0] !== '') rows.push(row)
    row = []
  }

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"'
          index += 1
        } else {
          inQuotes = false
        }
      } else {
        field += char
      }
    } else if (char === '"') {
      inQuotes = true
    } else if (char === ',') {
      pushField()
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index += 1
      pushRow()
    } else {
      field += char
    }
  }
  if (field !== '' || row.length > 0) pushRow()
  return rows
}

// ---------------------------------------------------------------------------
// CSV — serialise
// ---------------------------------------------------------------------------

function csvField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

export function serialiseCsv(rows: Array<Array<string>>): string {
  return rows.map((row) => row.map(csvField).join(',')).join('\r\n') + '\r\n'
}

// ---------------------------------------------------------------------------
// Interchange conversion
// ---------------------------------------------------------------------------

function nonEmpty(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

/** Convert spreadsheet rows (first row = header) to interchange questions. */
export function rowsToInterchange(rows: string[][]): InterchangeQuestion[] {
  if (rows.length < 2) return []
  const header = rows[0].map((column) => column.trim())
  const unknown = header.filter((column) => !SPREADSHEET_COLUMNS.includes(column as SpreadsheetColumn))
  if (unknown.length > 0) {
    throw new SpreadsheetError(1, `unknown column(s): ${unknown.join(', ')}`)
  }
  const missing = (['questionCode', 'questionText', 'optionA', 'optionB', 'optionC', 'optionD', 'correctAnswer', 'explanation'] as const)
    .filter((column) => !header.includes(column))
  if (missing.length > 0) {
    throw new SpreadsheetError(1, `missing required column(s): ${missing.join(', ')}`)
  }

  const questions: InterchangeQuestion[] = []
  for (let index = 1; index < rows.length; index += 1) {
    const cells = rows[index]
    const cell = (column: SpreadsheetColumn): string => {
      const position = header.indexOf(column)
      return position >= 0 ? (cells[position] ?? '') : ''
    }
    const responseType = nonEmpty(cell('responseType')) ?? 'single'
    const row: InterchangeQuestion = {
      questionCode: cell('questionCode'),
      questionText: cell('questionText'),
      optionA: cell('optionA'),
      optionB: cell('optionB'),
      optionC: cell('optionC'),
      optionD: cell('optionD'),
      responseType: 'single',
      correctAnswer: cell('correctAnswer') || null,
      explanation: cell('explanation'),
      difficulty: (nonEmpty(cell('difficulty')) as 'easy' | 'medium' | 'hard') ?? 'medium',
      presentationType:
        (nonEmpty(cell('presentationType')) as InterchangeQuestion['presentationType']) ?? 'text',
      paper: (nonEmpty(cell('paper')) as 'I' | 'II') ?? 'I',
      tags: cell('tags')
        .split(/[;|]/)
        .map((tag) => tag.trim())
        .filter(Boolean)
        .join(','),
      sourceType: 'practice',
      status: 'review',
      ...(nonEmpty(cell('syllabusUnit')) ? { syllabusUnit: cell('syllabusUnit') } : {}),
    }
    // The simple-field contract supports single-response questions only;
    // multiple/numeric rows belong to the JSON interchange lane.
    if (responseType !== 'single') {
      throw new SpreadsheetError(
        index + 1,
        'only single-response questions are supported in the spreadsheet lane; use the JSON interchange for multiple/numeric',
      )
    }
    if (!row.correctAnswer || !['A', 'B', 'C', 'D'].includes(row.correctAnswer)) {
      throw new SpreadsheetError(index + 1, 'correctAnswer must be one of A, B, C, D')
    }
    questions.push(row)
  }
  return questions
}

/** Convert interchange questions to spreadsheet rows (header included). */
export function interchangeToRows(questions: InterchangeQuestion[]): string[][] {
  const rows: string[][] = [[...SPREADSHEET_COLUMNS]]
  for (const question of questions) {
    rows.push([
      question.questionCode,
      question.questionText,
      question.optionA,
      question.optionB,
      question.optionC,
      question.optionD,
      question.correctAnswer ?? '',
      question.explanation,
      question.difficulty ?? 'medium',
      question.responseType,
      question.presentationType ?? 'text',
      question.paper ?? 'I',
      question.syllabusUnit ?? '',
      question.tags
        ? question.tags
            .split(',')
            .map((tag) => tag.trim())
            .filter(Boolean)
            .join(';')
        : '',
    ])
  }
  return rows
}

export function questionsToCsv(questions: InterchangeQuestion[]): string {
  return serialiseCsv(interchangeToRows(questions))
}

export function csvToQuestions(text: string): InterchangeQuestion[] {
  return rowsToInterchange(parseCsv(text))
}

// ---------------------------------------------------------------------------
// SpreadsheetML 2003 (.xls) export — pure XML, no binary writer
// ---------------------------------------------------------------------------

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // strip control characters that are illegal in XML 1.0
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
}

/**
 * Render an Excel-openable SpreadsheetML 2003 workbook with a single
 * "Questions" worksheet.
 */
export function questionsToExcelXml(questions: InterchangeQuestion[]): string {
  const rows = interchangeToRows(questions)
  const body = rows
    .map(
      (row) =>
        '        <Row>' +
        row
          .map((cell) => `<Cell><Data ss:Type="String">${xmlEscape(cell)}</Data></Cell>`)
          .join('') +
        '</Row>',
    )
    .join('\n')

  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="hdr">
      <Font ss:Bold="1"/>
    </Style>
  </Styles>
  <Worksheet ss:Name="Questions">
    <Table>
${body}
    </Table>
  </Worksheet>
</Workbook>
`
}
