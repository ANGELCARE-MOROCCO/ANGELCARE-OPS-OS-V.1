'use client'
import {useEffect,useRef,type ComponentPropsWithoutRef} from 'react'
import {registerCommercialCard,refreshCommercialCard,type Density} from './CommercialCardDispatcher'
import styles from './approved-cards.module.css'
/** Native priced plans/formulas are not catalogue offers: keep their native
 * identity, full terms, selection state and buttons, with the common rim. */
export function NativeCommercialCard({density='tall',className='',children,...props}:ComponentPropsWithoutRef<'article'>&{density?:Density}){
 const ref=useRef<HTMLElement>(null)
 useEffect(()=>{if(ref.current)return registerCommercialCard(ref.current)},[])
 useEffect(()=>{if(ref.current)refreshCommercialCard(ref.current)},[density,children])
 return <article {...props} ref={ref} className={styles.nativeFrame+' '+className} data-commercial-frame="native" data-card-density={density}>{children}</article>
}
