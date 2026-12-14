import { NextResponse } from 'next/server'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

function packagedRevision(): string | undefined {
  try {
    const value = readFileSync(join(process.cwd(), 'ANGELCARE_RELEASE_REVISION'), 'utf8').trim()
    return /^[a-f0-9]{40}$/.test(value) ? value : undefined
  } catch { return undefined }
}

export const dynamic = 'force-dynamic'

export async function GET() {
  return NextResponse.json({
    status: 'live',
    service: 'sanila-marketplace',
    revision: packagedRevision() || process.env.VERCEL_GIT_COMMIT_SHA || process.env.SANILA_RELEASE_SHA || process.env.GITHUB_SHA || 'unresolved',
    node: process.version,
    uptimeSeconds: Math.round(process.uptime()),
    observedAt: new Date().toISOString(),
  }, { headers: { 'Cache-Control': 'no-store' } })
}
