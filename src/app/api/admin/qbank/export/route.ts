import { NextRequest, NextResponse } from 'next/server'
import { exportBankDocument } from '@/lib/qbank/interchange'
import { db } from '@/lib/db'
import { questionsToCsv, questionsToExcelXml } from '@/lib/qbank/spreadsheet'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'

/**
 * GET /api/admin/qbank/export?bank=code&format=json|csv|xls
 *
 * Export a bank as the versioned JSON interchange document (default) or as
 * the simple-field spreadsheet lane (CSV / SpreadsheetML). Exports include
 * answer material and provenance — qbank.import permission required.
 */
export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'qbank.import')
    if (!isActor(actor)) return actor

    const { searchParams } = new URL(request.url)
    const bankCode = searchParams.get('bank')
    const format = searchParams.get('format') ?? 'json'
    if (!bankCode) {
      return NextResponse.json({ error: 'bank query parameter is required' }, { status: 400 })
    }

    const document = await exportBankDocument(bankCode)

    if (format === 'csv') {
      return new NextResponse(questionsToCsv(document.questions), {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${bankCode}-export.csv"`,
        },
      })
    }
    if (format === 'xls') {
      return new NextResponse(questionsToExcelXml(document.questions), {
        headers: {
          'Content-Type': 'application/vnd.ms-excel',
          'Content-Disposition': `attachment; filename="${bankCode}-export.xls"`,
        },
      })
    }

    const count = await db.question.count({
      where: { bank: { code: bankCode } },
    })
    return NextResponse.json({ ...document, count })
  } catch (error) {
    return adminError(error)
  }
}
