import type {MarketplaceRequestContext} from '../domain/types'
export function canPromo(c:MarketplaceRequestContext){return ['ceo','admin','super_admin'].includes(c.actor.sourceRole)||(c.roleKeys.includes('marketplace_admin')&&c.assignments.some(a=>a.scopeType==='global'))}
