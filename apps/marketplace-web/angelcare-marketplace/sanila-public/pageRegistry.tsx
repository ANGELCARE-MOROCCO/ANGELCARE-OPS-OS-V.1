import { EnterpriseTransport, EnterpriseCommunication, EnterpriseLibrary, EnterpriseInventory, EnterpriseClaims, EnterpriseReports, EnterpriseSolutions, EnterpriseNursery, EnterprisePrivateSchool, EnterpriseSchoolGroup } from './enterprise/Batch2'
import { EnterpriseHome, EnterpriseProduct, EnterpriseFeatures, EnterpriseDirection, EnterpriseAdministration, EnterpriseAdmissions, EnterpriseAttendance, EnterprisePedagogy, EnterpriseFinance, EnterprisePayroll } from './enterprise/Enterprise'
import type { ComponentType } from 'react'
import { AccessPage } from './pages/AccessPage'
import { ContactPage } from './pages/ContactPage'
import { DemoPage } from './pages/DemoPage'
import { FAQPage } from './pages/FAQPage'
import { ImplementationPage } from './pages/ImplementationPage'
import { OnboardingPage } from './pages/OnboardingPage'
import { PricingPage } from './pages/PricingPage'
import { ResourcesPage } from './pages/ResourcesPage'
import { SecurityPage } from './pages/SecurityPage'

export const SANILA_PAGE_COMPONENTS: Record<string, ComponentType> = {
  accueil: EnterpriseHome,
  produit: EnterpriseProduct,
  fonctionnalites: EnterpriseFeatures,
  direction: EnterpriseDirection,
  administration: EnterpriseAdministration,
  admissions: EnterpriseAdmissions,
  presences: EnterpriseAttendance,
  pedagogie: EnterprisePedagogy,
  finance: EnterpriseFinance,
  paie: EnterprisePayroll,
  transport: EnterpriseTransport,
  communication: EnterpriseCommunication,
  bibliotheque: EnterpriseLibrary,
  inventaire: EnterpriseInventory,
  reclamations: EnterpriseClaims,
  rapports: EnterpriseReports,
  solutions: EnterpriseSolutions,
  'solutions/creches-maternelles': EnterpriseNursery,
  'solutions/ecoles-privees': EnterprisePrivateSchool,
  'solutions/groupes-scolaires': EnterpriseSchoolGroup,
  securite: SecurityPage,
  'mise-en-service': ImplementationPage,
  tarifs: PricingPage,
  ressources: ResourcesPage,
  faq: FAQPage,
  demonstration: DemoPage,
  contact: ContactPage,
  'creer-mon-etablissement': OnboardingPage,
  connexion: AccessPage,
}
