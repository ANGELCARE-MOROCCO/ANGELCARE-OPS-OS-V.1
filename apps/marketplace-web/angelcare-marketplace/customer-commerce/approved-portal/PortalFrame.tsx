import type {ReactNode} from 'react'
import type {Locale} from './model'
import {CustomerPortalNavigation,PortalSubnavigation} from '../components/CustomerPortalNavigation'
import {PortalMedia} from './PortalMedia'
import s from './portal.module.css'
export function PortalFrame({children,locale}:{children:ReactNode;locale:Locale}){return <div className={s.frame} data-ac-customer-portal="approved-r1" dir={locale==='ar'?'rtl':'ltr'}><CustomerPortalNavigation locale={locale}/><div className={s.content}><PortalSubnavigation locale={locale}/><PortalMedia>{children}</PortalMedia></div></div>}
