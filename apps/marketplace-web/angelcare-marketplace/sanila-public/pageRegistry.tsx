import { EnterpriseHome, EnterpriseProduct, EnterpriseFeatures, EnterpriseDirection, EnterpriseAdministration, EnterpriseAdmissions, EnterpriseAttendance, EnterprisePedagogy, EnterpriseFinance, EnterprisePayroll } from './enterprise/Enterprise'
import type { ComponentType } from 'react'
import { AccessPage } from './pages/AccessPage'
import { ClaimsPage } from './pages/ClaimsPage'
import { CommunicationPage } from './pages/CommunicationPage'
import { ContactPage } from './pages/ContactPage'
import { DemoPage } from './pages/DemoPage'
import { FAQPage } from './pages/FAQPage'
import { ImplementationPage } from './pages/ImplementationPage'
import { InventoryPage } from './pages/InventoryPage'
import { LibraryPage } from './pages/LibraryPage'
import { NurserySolutionPage } from './pages/NurserySolutionPage'
import { OnboardingPage } from './pages/OnboardingPage'
import { PricingPage } from './pages/PricingPage'
import { PrivateSchoolSolutionPage } from './pages/PrivateSchoolSolutionPage'
import { ReportsPage } from './pages/ReportsPage'
import { ResourcesPage } from './pages/ResourcesPage'
import { SchoolGroupSolutionPage } from './pages/SchoolGroupSolutionPage'
import { SecurityPage } from './pages/SecurityPage'
import { SolutionsPage } from './pages/SolutionsPage'
import { TransportPage } from './pages/TransportPage'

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
  transport: TransportPage,
  communication: CommunicationPage,
  bibliotheque: LibraryPage,
  inventaire: InventoryPage,
  reclamations: ClaimsPage,
  rapports: ReportsPage,
  solutions: SolutionsPage,
  'solutions/creches-maternelles': NurserySolutionPage,
  'solutions/ecoles-privees': PrivateSchoolSolutionPage,
  'solutions/groupes-scolaires': SchoolGroupSolutionPage,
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
