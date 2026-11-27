import { NextResponse } from "next/server"
import { createEmailOSCoreDb } from "@/lib/email-os-core/db"
import { credentialAdmin } from "@/app/api/opsos/windows-node/mailbox-credentials/_shared"

export async function GET(request: Request) {
  try {
    const auth=await credentialAdmin(request)
    if(!auth.ok)return auth.response
    const db = createEmailOSCoreDb()
    const { data, error } = await db.from("email_os_core_mailbox_credentials").select("id,mailbox_id,provider_profile_id,email_address,username,status,updated_at,last_test_status,last_tested_at").order("updated_at", { ascending: false }).limit(250)
    if (error) throw error
    return NextResponse.json({ ok: true, data: data || [] }, {headers:{"cache-control":"no-store, private"}})
  } catch (error) {
    return NextResponse.json({ ok: false, error: "Failed to load mailbox credentials" }, { status: 500 })
  }
}
