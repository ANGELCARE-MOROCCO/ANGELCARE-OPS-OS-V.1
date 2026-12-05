'use client';
import {PortalText,PortalInput} from '../../customer-commerce/approved-portal/PortalLocale'
import { FormEvent, useState } from 'react';
import type { FamilyChild, NeedsDiagnostic } from '../types';
import { familyRequestLabel, familyRequestNeed } from '@/angelcare-marketplace/families-storefront/experience';
import styles from '../family.module.css';
export function QuoteRequestForm({ children, diagnostics, initialNeed }: {
    children: FamilyChild[];
    diagnostics: NeedsDiagnostic[];
    initialNeed?: string | null;
}) { const need = familyRequestNeed(initialNeed); const needLabel = familyRequestLabel(need); const [state, setState] = useState<'idle' | 'sending' | 'success' | 'error'>('idle'); const [message, setMessage] = useState(''); async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setState('sending'); const formElement = event.currentTarget; const form = new FormData(formElement); try {
    const response = await fetch('/api/angelcare-marketplace/family/requests', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ childId: form.get('childId'), diagnosticId: form.get('diagnosticId'), serviceFamily: form.get('serviceFamily'), city: form.get('city'), requestedStartDate: form.get('requestedStartDate'), durationExpectation: form.get('durationExpectation'), schedule: { days: form.getAll('days'), timeWindow: form.get('timeWindow') }, locationNotes: form.get('locationNotes'), priorities: form.getAll('priorities') }) });
    const payload = await response.json() as {
        data?: {
            public_reference?: string;
        };
        error?: {
            message?: string;
        };
    };
    if (!response.ok || !payload.data)
        throw new Error(payload.error?.message || 'Transmission impossible.');
    setState('success');
    setMessage(`Demande transmise · ${payload.data.public_reference}`);
    formElement.reset();
}
catch (error) {
    setState('error');
    setMessage(error instanceof Error ? error.message : 'Transmission impossible.');
} } return <section className={styles.formCard}><header className={styles.formHeader}><span><PortalText text="Demande de qualification"/></span><h1><PortalText text="Décrivez le service attendu."/></h1><p><PortalText text="Cette étape crée une demande persistante. La proposition et les conditions sont préparées après vérification humaine."/></p></header><form className={styles.form} onSubmit={submit}>{need ? <input type="hidden" name="priorities" value={'Univers famille : ' + need}/> : null}<div className={styles.field}><label><PortalText text="Enfant"/></label><select className={styles.select} name="childId"><option value=""><PortalText text="À préciser"/></option>{children.map(child => <option value={child.id} key={child.id}>{child.first_name}</option>)}</select></div><div className={styles.field}><label><PortalText text="Diagnostic lié"/></label><select className={styles.select} name="diagnosticId"><option value=""><PortalText text="Aucun"/></option>{diagnostics.map(item => <option value={item.id} key={item.id}>{item.public_reference}</option>)}</select></div><div className={styles.field}><label><PortalText text="Famille de service"/></label><select className={styles.select} name="serviceFamily" required defaultValue={needLabel || ''}><option value=""><PortalText text="Sélectionner"/></option>{needLabel ? <option value={needLabel}>{needLabel}</option> : null}<option value="Accompagnement à domicile"><PortalText text="Accompagnement à domicile"/></option><option value="Animation ludique structurée"><PortalText text="Animation ludique structurée"/></option><option value="Mother & Baby Care non médical"><PortalText text="Mother & Baby Care non médical"/></option><option value="Accompagnement événementiel"><PortalText text="Accompagnement événementiel"/></option><option value="Besoin à qualifier"><PortalText text="Besoin à qualifier"/></option></select></div><div className={styles.field}><label><PortalText text="Ville"/></label><input className={styles.input} name="city" required/></div><div className={styles.field}><label><PortalText text="Date souhaitée"/></label><input className={styles.input} type="date" name="requestedStartDate"/></div><div className={styles.field}><label><PortalText text="Durée envisagée"/></label><PortalInput className={styles.input} name="durationExpectation" placeholder="Ponctuel, semaine, mois…"/></div><div className={styles.fieldFull}><div className={styles.checkGrid}>{['Sécurité', 'Disponibilité', 'Développement', 'Rapport parent', 'Continuité', 'Flexibilité'].map(value => <label className={styles.check} key={value}><input type="checkbox" name="priorities" value={value}/><PortalText text={value}/></label>)}</div></div><div className={styles.fieldFull}><div className={styles.field}><label><PortalText text="Informations de lieu et d’accès"/></label><textarea className={styles.textarea} name="locationNotes"/></div></div><button className={styles.primary} disabled={state === 'sending'}><PortalText text={state === 'sending' ? 'Transmission…' : 'Transmettre la demande'}/></button>{message ? <div className={styles.message}><PortalText text={message}/></div> : null}</form></section>; }
