import { NextResponse } from 'next/server'
import { getCbtCatalogue } from '@/lib/cbt/catalogue'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { withHttpMetrics } from '@/lib/cbt/metrics'

async function GET_catalogue() {
  try {
    const identity = await getCbtIdentity()
    const catalogue = await getCbtCatalogue(identity)
    return NextResponse.json(catalogue)
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

export async function GET(): Promise<Response> {
  return withHttpMetrics('cbt.catalogue', GET_catalogue)
}
