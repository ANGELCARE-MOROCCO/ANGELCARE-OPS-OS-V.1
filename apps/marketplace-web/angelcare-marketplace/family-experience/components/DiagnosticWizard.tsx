'use client';
import {PortalText,PortalInput} from '../../customer-commerce/approved-portal/PortalLocale'
import { FormEvent, useState } from 'react';
import type { FamilyChild } from '../types';
import styles from '../family.module.css';
const goals = ['Éveil et découverte', 'Langage et communication', 'Motricité', 'Créativité', 'Autonomie', 'Soutien scolaire'];
const routines = ['Repas', 'Sieste', 'Hygiène', 'Lecture', 'Jeux sans écran', 'Sorties encadrées'];
const priorities = ['Sécurité', 'Structure', 'Développement', 'Continuité', 'Flexibilité horaire', 'Compte rendu parent'];
export function DiagnosticWizard({ children }: {
    children: FamilyChild[];
}) { const [step, setStep] = useState(0); const [state, setState] = useState<'idle' | 'sending' | 'success' | 'error'>('idle'); const [message, setMessage] = useState(''); async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const form = new FormData(event.currentTarget); setState('sending'); try {
    const response = await fetch('/api/angelcare-marketplace/family/diagnostics', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ childId: form.get('childId'), scheduleNeeds: { days: form.getAll('days'), timeWindow: form.get('timeWindow') }, developmentGoals: form.getAll('developmentGoals'), routineNeeds: form.getAll('routineNeeds'), safetyConstraints: String(form.get('safetyConstraints') || '').split('\n').filter(Boolean), familyPriorities: form.getAll('familyPriorities'), freeContext: form.get('freeContext') }) });
    const payload = await response.json() as {
        data?: {
            public_reference?: string;
        };
        error?: {
            message?: string;
        };
    };
    if (!response.ok || !payload.data)
        throw new Error(payload.error?.message || 'Diagnostic impossible.');
    setState('success');
    setMessage(`Diagnostic transmis · ${payload.data.public_reference}`);
}
catch (error) {
    setState('error');
    setMessage(error instanceof Error ? error.message : 'Diagnostic impossible.');
} } return <div className={styles.wizard}><aside className={styles.steps}>{['Enfant', 'Organisation', 'Objectifs', 'Routines', 'Priorités'].map((label, index) => <button type="button" className={styles.step} data-active={step === index} data-complete={step > index} onClick={() => setStep(index)} key={label}>{index + 1}. <PortalText text={label}/></button>)}</aside><section className={styles.formCard}><header className={styles.formHeader}><span><PortalText text="Diagnostic de besoin"/></span><h1><PortalText text="Comprendre avant de recommander."/></h1><p><PortalText text="Le diagnostic produit un dossier structuré. Il ne génère ni prix automatique, ni promesse de disponibilité."/></p></header><form className={styles.form} onSubmit={submit}><div className={styles.fieldFull} hidden={step !== 0}><div className={styles.field}><label><PortalText text="Enfant concerné"/></label><select className={styles.select} name="childId" required><option value=""><PortalText text="Sélectionner"/></option>{children.map(child => <option value={child.id} key={child.id}>{child.first_name} · {child.age_group}</option>)}</select></div></div><div className={styles.fieldFull} hidden={step !== 1}><div className={styles.checkGrid}>{['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'].map(day => <label className={styles.check} key={day}><input type="checkbox" name="days" value={day}/><PortalText text={day}/></label>)}</div><div className={styles.field}><label><PortalText text="Fenêtre horaire souhaitée"/></label><PortalInput className={styles.input} name="timeWindow" placeholder="Ex. 09:00–13:00"/></div></div><div className={styles.fieldFull} hidden={step !== 2}><div className={styles.checkGrid}>{goals.map(value => <label className={styles.check} key={value}><input type="checkbox" name="developmentGoals" value={value}/><PortalText text={value}/></label>)}</div></div><div className={styles.fieldFull} hidden={step !== 3}><div className={styles.checkGrid}>{routines.map(value => <label className={styles.check} key={value}><input type="checkbox" name="routineNeeds" value={value}/><PortalText text={value}/></label>)}</div><div className={styles.field}><label><PortalText text="Contraintes de sécurité à signaler"/></label><textarea className={styles.textarea} name="safetyConstraints"/></div></div><div className={styles.fieldFull} hidden={step !== 4}><div className={styles.checkGrid}>{priorities.map(value => <label className={styles.check} key={value}><input type="checkbox" name="familyPriorities" value={value}/><PortalText text={value}/></label>)}</div><div className={styles.field}><label><PortalText text="Contexte libre"/></label><textarea className={styles.textarea} name="freeContext"/></div></div><div className={styles.actions}><button type="button" className={styles.secondary} disabled={step === 0} onClick={() => setStep(value => Math.max(0, value - 1))}><PortalText text="Précédent"/></button>{step < 4 ? <button type="button" className={styles.primary} onClick={() => setStep(value => Math.min(4, value + 1))}><PortalText text="Continuer"/></button> : <button className={styles.primary} disabled={state === 'sending'}><PortalText text={state === 'sending' ? 'Transmission…' : 'Transmettre le diagnostic'}/></button>}</div>{message ? <div className={styles.message}><PortalText text={message}/></div> : null}</form></section></div>; }
