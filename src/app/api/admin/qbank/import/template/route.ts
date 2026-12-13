import { NextRequest, NextResponse } from 'next/server'
import {
  SPREADSHEET_COLUMNS,
  questionsToCsv,
  questionsToExcelXml,
} from '@/lib/qbank/spreadsheet'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'

/**
 * GET /api/admin/qbank/import/template?format=csv|xls — download an empty
 * import template (header row only) for the simple-field spreadsheet lane.
 */
export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'qbank.import')
    if (!isActor(actor)) return actor

    const format = new URL(request.url).searchParams.get('format') ?? 'csv'
    if (format === 'xls') {
      return new NextResponse(questionsToExcelXml([]), {
        headers: {
          'Content-Type': 'application/vnd.ms-excel',
          'Content-Disposition': 'attachment; filename="netprep-question-import-template.xls"',
        },
      })
    }
    return new NextResponse(questionsToCsv([]), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="netprep-question-import-template.csv"',
      },
    })
  } catch (error) {
    return adminError(error)
  }
}

/** Column contract is exposed for API discovery. */
export async function OPTIONS() {
  return NextResponse.json({ columns: SPREADSHEET_COLUMNS })
}
