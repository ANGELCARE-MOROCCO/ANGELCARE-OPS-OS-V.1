import {canPromo} from '../promo-studio/access'
import { hasMarketplacePermission, hasMarketplaceWorkspaceAccess } from '../auth/context'
import type { ReactNode } from 'react'
import type { MarketplaceRequestContext } from '../domain/types'
import { ADMIN_WORKSPACE_REGISTRY } from '../admin-excellence/workspace-registry'
import { getAdminShellSnapshot } from '../admin-shell/repository'
import type { AdminShellWorkspace } from '../admin-shell/types'
import { access as seoAccess } from '../seo-power/repository'
import { AdminShellChrome } from './AdminShellChrome'
import { accessibleJobkixAdminEntries } from '../jobkix/admin-navigation/access'
import { JOBKIX_HUB_PATH } from '../jobkix/admin-navigation/registry'

const SANILA_WORKSPACES: AdminShellWorkspace[] = [
  { href: '/angelcare-marketplace/admin/sanila', domain: 'sanila', label: 'SANILA · Commandement', dynamic: false },
  { href: '/angelcare-marketplace/admin/sanila/demo', domain: 'sanila', label: 'SANILA · Demo Control', dynamic: false },
  { href: '/angelcare-marketplace/admin/sanila/requests', domain: 'sanila', label: 'SANILA · Demandes live', dynamic: false },
  { href: '/angelcare-marketplace/admin/sanila/access', domain: 'sanila', label: 'SANILA · Accès & PIN', dynamic: false },
  { href: '/angelcare-marketplace/admin/sanila/sessions', domain: 'sanila', label: 'SANILA · Sessions', dynamic: false },
  { href: '/angelcare-marketplace/admin/sanila/prospects', domain: 'sanila', label: 'SANILA · Prospects', dynamic: false },
  { href: '/angelcare-marketplace/admin/sanila/public-world', domain: 'sanila', label: 'SANILA · Public World', dynamic: false },
  { href: '/angelcare-marketplace/admin/sanila/studio', domain: 'sanila', label: 'SANILA · Hard-coded Imagery Studio', dynamic: false },
  { href: '/angelcare-marketplace/admin/sanila/pages', domain: 'sanila', label: 'SANILA · Pages', dynamic: false },
  { href: '/angelcare-marketplace/admin/sanila/shell', domain: 'sanila', label: 'SANILA · Shell', dynamic: false },
  { href: '/angelcare-marketplace/admin/sanila/navigation', domain: 'sanila', label: 'SANILA · Navigation', dynamic: false },
  { href: '/angelcare-marketplace/admin/sanila/forms', domain: 'sanila', label: 'SANILA · Forms', dynamic: false },
  { href: '/angelcare-marketplace/admin/sanila/media', domain: 'sanila', label: 'SANILA · Media', dynamic: false },
  { href: '/angelcare-marketplace/admin/sanila/themes', domain: 'sanila', label: 'SANILA · Thèmes', dynamic: false },
  { href: '/angelcare-marketplace/admin/sanila/seo', domain: 'sanila', label: 'SANILA · SEO', dynamic: false },
  { href: '/angelcare-marketplace/admin/sanila/publication', domain: 'sanila', label: 'SANILA · Publication', dynamic: false },
  { href: '/angelcare-marketplace/admin/sanila/audit', domain: 'sanila', label: 'SANILA · Audit', dynamic: false },
  { href: '/angelcare-marketplace/admin/sanila/health', domain: 'sanila', label: 'SANILA · Health', dynamic: false },
]


const IMPORT_WORKSPACES: AdminShellWorkspace[] = [
  { href: '/angelcare-marketplace/admin/imports', domain: 'imports', label: 'Imports · Commandement', dynamic: false },
  { href: '/angelcare-marketplace/admin/imports/product', domain: 'imports', label: 'Imports · Product 360', dynamic: false },
  { href: '/angelcare-marketplace/admin/imports/category-native', domain: 'imports', label: 'Imports · Category-Native', dynamic: false },
  { href: '/angelcare-marketplace/admin/imports/media', domain: 'imports', label: 'Imports · Media Vault', dynamic: false },
  { href: '/angelcare-marketplace/admin/imports/localization', domain: 'imports', label: 'Imports · Localisation', dynamic: false },
  { href: '/angelcare-marketplace/admin/imports/wallet', domain: 'imports', label: 'Imports · Wallet', dynamic: false },
  { href: '/angelcare-marketplace/admin/imports/expert-commerce', domain: 'imports', label: 'Imports · Commerce expert', dynamic: false },
]

function workspaces(canDce: boolean): AdminShellWorkspace[] {
  const existing = [...ADMIN_WORKSPACE_REGISTRY,{href:'/angelcare-marketplace/admin/hotline',domain:'hotline',label:'HOTLINE · Réception',dynamic:false,source:'hotline-os-r1'},{href:'/angelcare-marketplace/admin/hotline/settings',domain:'hotline',label:'HOTLINE · Studio',dynamic:false,source:'hotline-os-r1'}].map(({ href, domain, label, dynamic }) => ({ href, domain, label, dynamic }))
  const seen = new Set(existing.map((item) => item.href))
  const withSanila = [...existing, ...SANILA_WORKSPACES.filter((item) => !seen.has(item.href))]
  const seenAll = new Set(withSanila.map((item) => item.href))
  return [...withSanila, ...IMPORT_WORKSPACES.filter((item) => !seenAll.has(item.href)), ...(canDce ? [{href:'/angelcare-marketplace/admin/digital-customer-experience',domain:'digital_experience',label:'Digital Customer Experience',dynamic:false}] : [])]
}

export async function AdminShell({ context, children }: { context: MarketplaceRequestContext; children: ReactNode }) {
  const canEmailingCenter=canPromo(context)&&process.env.ANGELCARE_EMAILING_CENTER_R7_ENABLED==='true'
  const canSeo = seoAccess(context).view
  const canDce = hasMarketplacePermission(context,'marketplace.digital_experience.view')
  const jobkixEntries = accessibleJobkixAdminEntries(context)
  const jobkixWorkspaces: AdminShellWorkspace[] = jobkixEntries.length ? [{href:JOBKIX_HUB_PATH,domain:'jobkix',label:'JOBKIX · Admin & workspaces',dynamic:false}, ...jobkixEntries.map(entry=>({href:entry.href,domain:'jobkix',label:'JOBKIX · '+entry.title,dynamic:false}))] : []
  const snapshot = await getAdminShellSnapshot(context)
  return (
    <AdminShellChrome
      locale={context.locale}
      actorDisplayName={context.actor.displayName}
      actorEmail={context.actor.email}
      roleKeys={context.roleKeys}
      territoryId={context.territoryId}
      permissionCount={context.permissions.length}
      canHotline={hasMarketplacePermission(context,'marketplace.hotline.view')}
      canDce={canDce}
      canJobkix={jobkixEntries.length>0}
      canPromoStudio={canPromo(context)}
      canEmailingCenter={canEmailingCenter}
      canSeo={canSeo}
      canSupplierCommand={hasMarketplaceWorkspaceAccess(context,'workspace.supplier_command')}
      snapshot={snapshot}
      workspaces={[...workspaces(canDce), ...(canSeo?[{href:'/angelcare-marketplace/admin/seo-power',domain:'web_presence',label:'SEO POWER',dynamic:false}]:[]), ...jobkixWorkspaces,...(canEmailingCenter?[{href:'/angelcare-marketplace/admin/emailing-center',domain:'emailing_center',label:'Emailing Center',dynamic:false}]:[]),...(canPromo(context)?[{href:'/angelcare-marketplace/admin/promo-studio',domain:'promo_studio',label:'PROMO STUDIO',dynamic:false},{href:'/angelcare-marketplace/admin/bd-network',domain:'bd_network',label:'BD Network',dynamic:false}]:[])]}
    >
      {children}
    </AdminShellChrome>
  )
}
