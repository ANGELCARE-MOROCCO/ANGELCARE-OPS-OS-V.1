import { test } from 'node:test'
import assert from 'node:assert/strict'
import {careLinkStaffPathKind as kind,isCareLinkStaffHost} from '../lib/carelink/staff-origin.ts'
test('staff page whitelist',()=>{
  for(const p of ['/carelink','/carelink/login','/carelink/missions','/carelink/missions/12','/carelink/schedule','/carelink/calendar','/carelink/messages','/carelink/notifications','/carelink/alerts','/carelink/history','/carelink/payments','/carelink/readiness','/carelink/profile','/carelink/safety','/carelink/support','/carelink/offline','/carelink/logout'])assert.equal(kind(p),'page',p)
})
test('only known APIs and assets',()=>{
  for(const p of ['/api/carelink/me','/api/carelink/missions/12/accept','/api/carelink/payments/disputes','/api/carelink/messages/1/read','/api/connect/livekit-token','/api/connect/attachments'])assert.equal(kind(p),'api',p)
  assert.equal(kind('/_next/image','/brand/angelcare-official.webp'),'asset')
  assert.equal(kind('/_next/static/chunks/main.js'),'asset')
  assert.equal(kind('/.well-known/assetlinks.json'),'trust')
})
test('fail closed',()=>{
  for(const p of ['/login','/carelink-ops','/carelink/ops','/carelink/ops/a','/api/carelink/ops/agents','/api/carelink/admin','/api/connect/broadcast','/api/connect/rls-health','/api/email-os','/carelink/missions/1/../ops','/carelink/%2e%2e','/carelink%2fops','/carelink//ops','/api/carelink/missions/1/ops','/api/persistence/local-storage','/angelcare-marketplace','/admin'])assert.equal(kind(p),'deny',p)
  assert.equal(kind('/_next/image','/api/carelink/ops'),'deny')
  assert.equal(kind('/_next/image','https://example.com/a.png'),'deny')
  assert.equal(isCareLinkStaffHost(new Headers({host:'carelink.angelcarehub.com'})),true)
  assert.equal(isCareLinkStaffHost(new Headers({host:'opsmanagement.angelcarehub.com'})),false)
  assert.equal(isCareLinkStaffHost(new Headers({host:'carelink.angelcarehub.com.evil.test'})),false)
})
