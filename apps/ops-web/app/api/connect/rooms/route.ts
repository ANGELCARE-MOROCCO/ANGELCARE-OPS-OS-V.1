import { NextResponse } from 'next/server'
import { getCareLinkConnectActor } from '@/lib/carelink/staff-connect-actor'
import { getConnectRooms } from '@/lib/connect/connect-repository'

export async function GET() {
  try {
    const user = await getCareLinkConnectActor()
    if (!user?.id) return NextResponse.json({ ok: false, data: { rooms: [] }, rooms: [], error: 'Unauthorized' }, { status: 401 })
    const rooms = await getConnectRooms(user as any)
    return NextResponse.json({ ok: true, data: { rooms }, rooms, error: null })
  } catch (error) {
    return NextResponse.json({ ok: false, data: { rooms: [] }, rooms: [], error: error instanceof Error ? error.message : 'Load Connect rooms failed' }, { status: 500 })
  }
}

