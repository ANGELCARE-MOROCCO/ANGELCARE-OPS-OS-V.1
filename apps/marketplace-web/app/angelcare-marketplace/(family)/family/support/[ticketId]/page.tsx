import {PortalText} from '@/angelcare-marketplace/customer-commerce/approved-portal/PortalLocale'
import { requireMarketplacePageContext } from '@/angelcare-marketplace/auth/context';
import { getSupportTicket } from '@/angelcare-marketplace/family-experience/repository';
import styles from '@/angelcare-marketplace/family-experience/family.module.css';
export default async function Page({ params }: {
    params: Promise<{
        ticketId: string;
    }>;
}) { const context = await requireMarketplacePageContext('marketplace.family.support.view'); const { ticketId } = await params; const { ticket, messages } = await getSupportTicket(context, ticketId); return <section className={styles.panel}><header className={styles.panelHeader}><div><h1>{ticket.subject}</h1><p>{ticket.public_reference} · {ticket.next_action || 'Traitement en cours'}</p></div><span className={styles.status} data-status={ticket.status}>{ticket.status}</span></header><div className={styles.timeline}>{messages.map(item => <article className={styles.timelineItem} key={item.id}><strong><PortalText text={item.author_type === 'family' ? 'Vous' : 'ANGELCARE'}/></strong><p>{item.body}</p><span>{new Date(item.created_at).toLocaleString('fr-FR')}</span></article>)}</div></section>; }
