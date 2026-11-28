import { NextResponse } from 'next/server'
import { getCareLinkConnectActor } from '@/lib/carelink/staff-connect-actor'
import { toConnectUser, touchConnectPresence } from '@/lib/connect/connect-repository'

export async function GET(req: Request) {
  try {
    const user = await getCareLinkConnectActor()
    if (!user?.id) return NextResponse.json({ ok: false, data: { user: null }, user: null, error: 'Unauthorized' }, { status: 401 })
    const route = new URL(req.url).searchParams.get('route')
    await touchConnectPresence(user as any, route)
    const connectUser = toConnectUser(user as any)
    return NextResponse.json({ ok: true, data: { user: connectUser }, user: connectUser, error: null })
  } catch (error) {
    return NextResponse.json({ ok: false, data: { user: null }, user: null, error: error instanceof Error ? error.message : 'Connect me failed' }, { status: 500 })
  }
}

