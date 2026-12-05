'use client';
import {PortalText} from '../../customer-commerce/approved-portal/PortalLocale'
import { FormEvent, useState } from 'react';
import styles from '../family.module.css';
export function ChildProfileForm() { const [state, setState] = useState<'idle' | 'sending' | 'success' | 'error'>('idle'); const [message, setMessage] = useState(''); async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setState('sending'); const formElement = event.currentTarget; const form = new FormData(formElement); try {
    const response = await fetch('/api/angelcare-marketplace/family/children', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ firstName: form.get('firstName'), birthDate: form.get('birthDate'), ageGroup: form.get('ageGroup'), gender: form.get('gender'), schoolLevel: form.get('schoolLevel'), languages: form.getAll('languages'), interests: String(form.get('interests') || '').split(',').map(value => value.trim()).filter(Boolean), allergies: form.get('allergies'), medicalBoundaries: form.get('medicalBoundaries'), supportNotes: form.get('supportNotes') }) });
    const payload = await response.json() as {
        data?: {
            public_reference?: string;
        };
        error?: {
            message?: string;
        };
    };
    if (!response.ok || !payload.data)
        throw new Error(payload.error?.message || 'Création impossible.');
    setState('success');
    setMessage(`Profil créé · ${payload.data.public_reference}`);
    formElement.reset();
}
catch (error) {
    setState('error');
    setMessage(error instanceof Error ? error.message : 'Création impossible.');
} } return <section className={styles.formCard}><header className={styles.formHeader}><span><PortalText text="Profil enfant privé"/></span><h1><PortalText text="Créer un profil utile, sans surcollecter."/></h1><p><PortalText text="Les informations servent au diagnostic, à la sécurité et à la préparation du service. Les limites médicales restent déclaratives et ne remplacent aucun avis professionnel."/></p></header><form className={styles.form} onSubmit={submit}><div className={styles.field}><label><PortalText text="Prénom"/></label><input className={styles.input} name="firstName" required/></div><div className={styles.field}><label><PortalText text="Date de naissance"/></label><input className={styles.input} type="date" name="birthDate" required/></div><div className={styles.field}><label><PortalText text="Tranche d’âge"/></label><select className={styles.select} name="ageGroup" required><option value=""><PortalText text="Sélectionner"/></option><option value="0-2"><PortalText text="0–2 ans"/></option><option value="3-5"><PortalText text="3–5 ans"/></option><option value="6-8"><PortalText text="6–8 ans"/></option><option value="9-12"><PortalText text="9–12 ans"/></option><option value="13+"><PortalText text="13 ans et plus"/></option></select></div><div className={styles.field}><label><PortalText text="Niveau scolaire"/></label><input className={styles.input} name="schoolLevel"/></div><div className={styles.fieldFull}><div className={styles.checkGrid}>{['fr', 'ar', 'en'].map(value => <label className={styles.check} key={value}><input type="checkbox" name="languages" value={value}/>{value.toUpperCase()}</label>)}</div></div><div className={styles.fieldFull}><div className={styles.field}><label><PortalText text="Centres d’intérêt · séparés par des virgules"/></label><input className={styles.input} name="interests"/></div></div><div className={styles.fieldFull}><div className={styles.field}><label><PortalText text="Allergies déclarées"/></label><textarea className={styles.textarea} name="allergies"/></div></div><div className={styles.fieldFull}><div className={styles.field}><label><PortalText text="Limites ou précautions déclarées"/></label><textarea className={styles.textarea} name="medicalBoundaries"/></div></div><div className={styles.fieldFull}><div className={styles.field}><label><PortalText text="Contexte utile"/></label><textarea className={styles.textarea} name="supportNotes"/></div></div><button className={styles.primary} disabled={state === 'sending'}><PortalText text={state === 'sending' ? 'Enregistrement…' : 'Créer le profil'}/></button>{message ? <div className={styles.message}><PortalText text={message}/></div> : null}</form></section>; }
