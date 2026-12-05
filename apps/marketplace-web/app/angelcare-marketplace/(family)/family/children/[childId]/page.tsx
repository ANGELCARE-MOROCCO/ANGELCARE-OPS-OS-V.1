import {PortalText} from '@/angelcare-marketplace/customer-commerce/approved-portal/PortalLocale'
import { requireMarketplacePageContext } from '@/angelcare-marketplace/auth/context';
import { getChild } from '@/angelcare-marketplace/family-experience/repository';
import styles from '@/angelcare-marketplace/family-experience/family.module.css';
export default async function Page({ params }: {
    params: Promise<{
        childId: string;
    }>;
}) { const context = await requireMarketplacePageContext('marketplace.family.children.view'); const { childId } = await params; const child = await getChild(context, childId); return <section className={styles.panel}><header className={styles.panelHeader}><div><h1>{child.first_name}</h1><p>{child.age_group} · {child.school_level || 'Niveau à préciser'}</p></div><span className={styles.status} data-status={child.status}>{child.status}</span></header><div className={styles.list}><div className={styles.listRow}><PortalText text="Langues"/><strong>{child.languages.join(', ') || 'À préciser'}</strong></div><div className={styles.listRow}><PortalText text="Intérêts"/><strong>{child.interests.join(', ') || 'À préciser'}</strong></div><div className={styles.listRow}><PortalText text="Allergies déclarées"/><strong>{child.allergies || 'Aucune déclarée'}</strong></div><div className={styles.listRow}><PortalText text="Limites de prise en charge"/><strong>{child.medical_boundaries || 'Aucune déclarée'}</strong></div></div></section>; }
