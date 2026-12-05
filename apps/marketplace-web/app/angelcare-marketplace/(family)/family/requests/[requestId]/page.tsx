import {PortalText} from '@/angelcare-marketplace/customer-commerce/approved-portal/PortalLocale'
import { requireMarketplacePageContext } from '@/angelcare-marketplace/auth/context';
import { getQuoteRequest } from '@/angelcare-marketplace/family-experience/repository';
import styles from '@/angelcare-marketplace/family-experience/family.module.css';
export default async function Page({ params }: {
    params: Promise<{
        requestId: string;
    }>;
}) { const context = await requireMarketplacePageContext('marketplace.family.requests.view'); const { requestId } = await params; const item = await getQuoteRequest(context, requestId); return <section className={styles.panel}><header className={styles.panelHeader}><div><h1>{item.service_family}</h1><p>{item.public_reference} · {item.city}</p></div><span className={styles.status} data-status={item.status}>{item.status}</span></header><div className={styles.list}><div className={styles.listRow}><PortalText text="Date souhaitée"/><strong>{item.requested_start_date || 'À confirmer'}</strong></div><div className={styles.listRow}><PortalText text="Durée"/><strong>{item.duration_expectation || 'À qualifier'}</strong></div><div className={styles.listRow}><PortalText text="Prochaine action"/><strong>{item.next_action || 'Qualification ANGELCARE'}</strong></div></div></section>; }
