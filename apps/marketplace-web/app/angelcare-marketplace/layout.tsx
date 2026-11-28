import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import styles from '@/angelcare-marketplace/design-system/marketplace.module.css'

export const metadata: Metadata = {
  title: {
    default: 'AngelCare — Childhood ecosystem',
    template: '%s · AngelCare',
  },
  description:
    'Écosystème innovant tout-en-un de l’enfance dès la naissance : familles, professionnels, éducation, services, équipements, formation et solutions B2B.',
}

export default function AngelCareMarketplaceLayout({ children }: { children: ReactNode }) {
  return <div className={styles.scope}>{children}</div>
}
