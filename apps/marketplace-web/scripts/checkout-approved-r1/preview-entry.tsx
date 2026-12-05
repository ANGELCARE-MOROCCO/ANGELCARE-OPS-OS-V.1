import React from 'react'
import {createRoot} from 'react-dom/client'
import {CheckoutExperience} from '../../angelcare-marketplace/conversion-universe/components/CheckoutExperience'
const p=new URLSearchParams(location.search),locale=(p.get('locale')||'fr') as 'fr'|'en'|'ar',scenario=p.get('case')||'guest'
createRoot(document.getElementById('root')!).render(<CheckoutExperience locale={locale} basketId="qa-basket" kind={scenario==='quote'?'quotation':'transactional'} resumeSessionKey={['resume','expired','receipt','stale'].includes(scenario)?'qa-session':null}/>)
