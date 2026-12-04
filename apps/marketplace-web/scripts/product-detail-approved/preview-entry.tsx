import React from 'react'
import {createRoot} from 'react-dom/client'
import {ProductCommerceExperience} from '../../angelcare-marketplace/product-commerce-experience/ProductCommerceExperience'
import {fixture} from './fixture'
const params=new URLSearchParams(location.search),locale=(params.get('locale')||'fr') as 'fr'|'en'|'ar',view=fixture(locale,params.get('mode')||'physical')
createRoot(document.getElementById('root')!).render(<ProductCommerceExperience view={view}/>)
