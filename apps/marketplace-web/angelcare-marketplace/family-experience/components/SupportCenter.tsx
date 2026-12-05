'use client';
import {PortalText} from '../../customer-commerce/approved-portal/PortalLocale'
import { FormEvent, useState } from 'react';
import type { SupportTicket } from '../types';
import styles from '../family.module.css';
export function SupportCenter({ initialTickets }: {
    initialTickets: SupportTicket[];
}) { const [tickets, setTickets] = useState(initialTickets); const [state, setState] = useState<'idle' | 'sending' | 'error'>('idle'); const [message, setMessage] = useState(''); async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setState('sending'); const formElement = event.currentTarget; const form = new FormData(formElement); try {
    const response = await fetch('/api/angelcare-marketplace/family/support', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ subject: form.get('subject'), category: form.get('category'), priority: form.get('priority'), message: form.get('message') }) });
    const payload = await response.json() as {
        data?: SupportTicket;
        error?: {
            message?: string;
        };
    };
    if (!response.ok || !payload.data)
        throw new Error(payload.error?.message || 'Ouverture impossible.');
    setTickets(items => [payload.data as SupportTicket, ...items]);
    formElement.reset();
    setState('idle');
    setMessage('Ticket ouvert avec une référence traçable.');
}
catch (error) {
    setState('error');
    setMessage(error instanceof Error ? error.message : 'Ouverture impossible.');
} } return <div className={styles.dashboardGrid}><section className={styles.formCard}><header className={styles.formHeader}><span><PortalText text="Support famille"/></span><h1><PortalText text="Ouvrir une demande claire."/></h1><p><PortalText text="Les urgences vitales ne doivent jamais être traitées par ce canal. Utilisez les services d’urgence appropriés."/></p></header><form className={styles.form} onSubmit={submit}><div className={styles.fieldFull}><div className={styles.field}><label><PortalText text="Objet"/></label><input className={styles.input} name="subject" required/></div></div><div className={styles.field}><label><PortalText text="Catégorie"/></label><select className={styles.select} name="category" required><option value="Information"><PortalText text="Information"/></option><option value="Demande de service"><PortalText text="Demande de service"/></option><option value="Mission"><PortalText text="Mission"/></option><option value="Rapport"><PortalText text="Rapport"/></option><option value="Facturation"><PortalText text="Facturation"/></option><option value="Réclamation"><PortalText text="Réclamation"/></option></select></div><div className={styles.field}><label><PortalText text="Priorité"/></label><select className={styles.select} name="priority"><option value="normal"><PortalText text="Normale"/></option><option value="high"><PortalText text="Haute"/></option><option value="urgent"><PortalText text="Urgente"/></option></select></div><div className={styles.fieldFull}><div className={styles.field}><label><PortalText text="Message"/></label><textarea className={styles.textarea} name="message" required/></div></div><button className={styles.primary} disabled={state === 'sending'}><PortalText text={state === 'sending' ? 'Ouverture…' : 'Ouvrir le ticket'}/></button>{message ? <div className={styles.message}><PortalText text={message}/></div> : null}</form></section><aside className={styles.panel}><header className={styles.panelHeader}><div><h2><PortalText text="Vos tickets"/></h2><p><PortalText text="Statut, propriétaire et prochaine étape."/></p></div></header><div className={styles.list}>{tickets.length ? tickets.map(ticket => <a className={styles.listRow} href={`/angelcare-marketplace/family/support/${ticket.id}`} key={ticket.id}><div><div className={styles.listTitle}>{ticket.subject}</div><div className={styles.listMeta}><span>{ticket.public_reference}</span><span>{ticket.next_action || 'Traitement en cours'}</span></div></div><span className={styles.status} data-status={ticket.status}>{ticket.status}</span></a>) : <div className={styles.empty}><PortalText text="Aucun ticket."/></div>}</div></aside></div>; }
