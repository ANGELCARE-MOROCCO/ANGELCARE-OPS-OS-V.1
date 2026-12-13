// FOT R01 — approved master structure; no duplicate scheduling authority.
export type SectionSpec = readonly [title:string,columns:string,key:string,lines:number]
export type FotSpec = {id:string,title:string,sections:readonly SectionSpec[]}
export const FOT:readonly FotSpec[] = [
  {
    "id": "PS-FOT-01",
    "title": "Situation opérationnelle globale",
    "sections": [
      [
        "Identification et période UTC",
        "Date UTC|Opérateur|Période|Référence",
        "identity",
        4
      ],
      [
        "Situation des quatre mondes",
        "Monde|Actifs|Planifiés|Veille|Expirés",
        "worlds",
        5
      ],
      [
        "Logos actuellement programmés",
        "Monde|Tag|Version|État",
        "logosNow",
        5
      ],
      [
        "Occupation des emplacements",
        "Monde|Inscrits|Gagnants|Réservés",
        "occupancy",
        5
      ],
      [
        "Activations des prochaines 24 h",
        "Heure UTC|Monde|Tag|Slot",
        "starts",
        7
      ],
      [
        "Expirations programmées",
        "Heure UTC|Monde|Tag|Slot",
        "ends",
        7
      ],
      [
        "Conflits de programmation",
        "Monde / slot|Gagnant|Concurrents",
        "conflicts",
        6
      ],
      [
        "Anomalies et interventions",
        "Réf.|Anomalie|Action|État",
        "incidents",
        8
      ],
      [
        "Consignes de relève",
        "Heure UTC|Consigne|Responsable|Suite",
        "manual",
        8
      ]
    ]
  },
  {
    "id": "PS-FOT-02",
    "title": "Planning annuel multi-mondes",
    "sections": [
      [
        "Calendrier annuel UTC",
        "Monde|Jan|Fév|Mar|Avr|Mai|Juin|Juil|Aoû|Sep|Oct|Nov|Déc",
        "months",
        5
      ],
      [
        "Programmation AngelCare",
        "Tag|Début UTC|Fin UTC|Récurrence",
        "annualAC",
        8
      ],
      [
        "Programmation KidFlix",
        "Tag|Début UTC|Fin UTC|Récurrence",
        "annualKF",
        8
      ],
      [
        "Programmation SANILA",
        "Tag|Début UTC|Fin UTC|Récurrence",
        "annualSA",
        8
      ],
      [
        "Programmation JobKix",
        "Tag|Début UTC|Fin UTC|Récurrence",
        "annualJK",
        8
      ],
      [
        "Événements saisonniers",
        "Événement|D-1|Fin exclusive|Monde",
        "manual",
        8
      ],
      [
        "Production des visuels",
        "Tag|Format|Échéance|Livraison",
        "manual",
        8
      ],
      [
        "Périodes de remplacement",
        "Monde|Tag|Début|Fin",
        "manual",
        8
      ],
      [
        "Synthèse annuelle",
        "Mois|Action|Responsable|État",
        "manual",
        8
      ]
    ]
  },
  {
    "id": "PS-FOT-03",
    "title": "Dispatch hebdomadaire & 24 heures",
    "sections": [
      [
        "Identification de la semaine",
        "Date UTC|Opérateur|Période|Référence",
        "identity",
        4
      ],
      [
        "Grille lundi–dimanche UTC",
        "Jour UTC|AC|KF|SA|JK",
        "week",
        7
      ],
      [
        "Grille horaire 00–23 UTC",
        "Heure|AC|KF|SA|JK",
        "hours",
        12
      ],
      [
        "Activations immédiates",
        "Monde|Tag|Slot|Début",
        "now",
        7
      ],
      [
        "Activations différées",
        "UTC|Monde|Tag|Slot",
        "starts",
        7
      ],
      [
        "Fins de diffusion",
        "UTC|Monde|Tag|Slot",
        "ends",
        7
      ],
      [
        "Régulation des chevauchements",
        "Monde / slot|Gagnant|Concurrents",
        "conflicts",
        7
      ],
      [
        "Médias en attente",
        "Tag|Carte|Média|Motif",
        "pending",
        7
      ],
      [
        "Relève opérationnelle",
        "Heure|Consigne|Responsable|État",
        "manual",
        8
      ]
    ]
  },
  {
    "id": "PS-FOT-04",
    "title": "Registre des identités & logos",
    "sections": [
      [
        "Identification du monde",
        "Monde|Capacité|Enregistrés|Restants",
        "logoCapacity",
        4
      ],
      [
        "Registre des logos",
        "Monde|Tag|Début|Fin|Version",
        "logos",
        9
      ],
      [
        "Logo natif de secours",
        "Monde|Chemin natif",
        "fallback",
        4
      ],
      [
        "Calendrier événementiel",
        "Tag|Début UTC|Fin UTC|Récurrence",
        "logoCalendar",
        8
      ],
      [
        "Contrôle des fichiers CSV",
        "Colonne|Règle",
        "csv",
        5
      ],
      [
        "Affectation Media Vault",
        "Tag|ID média|Statut",
        "logoAssets",
        8
      ],
      [
        "Effets et cycles",
        "Tag|Effet|Secondes|Boucle",
        "logoEffects",
        8
      ],
      [
        "Activation en lot",
        "Tag|Activer|Désactiver|Effet",
        "manual",
        8
      ],
      [
        "Historique et versions",
        "Monde|Tag|Version|État",
        "logoVersions",
        8
      ]
    ]
  },
  {
    "id": "PS-FOT-05",
    "title": "Matrice des expositions commerciales",
    "sections": [
      [
        "Répertoire des 77 pages",
        "Monde|Page|URL FR|Slots",
        "pages",
        8
      ],
      [
        "Matrice AngelCare",
        "Page|Ancre|État prévu|Tag",
        "matrixAC",
        8
      ],
      [
        "Matrice KidFlix",
        "Page|Ancre|État prévu|Tag",
        "matrixKF",
        8
      ],
      [
        "Matrice SANILA",
        "Page|Ancre|État prévu|Tag",
        "matrixSA",
        8
      ],
      [
        "Matrice JobKix",
        "Page|Ancre|État prévu|Tag",
        "matrixJK",
        8
      ],
      [
        "Occupation commerciale",
        "Monde|Inscrits|Gagnants|Réservés",
        "occupancy",
        5
      ],
      [
        "Disponibilité future",
        "Monde|Slot|Tag|Début",
        "future",
        7
      ],
      [
        "Observations du rendu public",
        "Monde|Page / slot|Appareil|État observé",
        "observations",
        8
      ],
      [
        "Anomalies de couverture",
        "Monde|Slot|Anomalie|Suite",
        "manual",
        8
      ]
    ]
  },
  {
    "id": "PS-FOT-06",
    "title": "Ordre de programmation & Load Sheet",
    "sections": [
      [
        "Identification de campagne",
        "Champ|Valeur",
        "campaign",
        7
      ],
      [
        "Monde, page et emplacement",
        "Champ|Valeur",
        "destination",
        4
      ],
      [
        "Fenêtre de diffusion UTC",
        "Champ|Valeur",
        "window",
        5
      ],
      [
        "Chargement carte A — 12 médias",
        "Pos.|ID média / fichier|État",
        "cardA",
        12
      ],
      [
        "Chargement carte B — 12 médias",
        "Pos.|ID média / fichier|État",
        "cardB",
        12
      ],
      [
        "Chargement carte C — 12 médias",
        "Pos.|ID média / fichier|État",
        "cardC",
        12
      ],
      [
        "Format commercial",
        "Champ|Valeur",
        "format",
        6
      ],
      [
        "Effets, transition et priorité",
        "Champ|Valeur",
        "motion",
        7
      ],
      [
        "Enregistrement et publication",
        "Heure|Action|Opérateur|Résultat",
        "manual",
        8
      ]
    ]
  },
  {
    "id": "PS-FOT-07",
    "title": "Bordereau Media Vault",
    "sections": [
      [
        "Références des actifs",
        "ID média|Fichier|Monde",
        "assetRefs",
        8
      ],
      [
        "Destination commerciale",
        "Monde|Slot|Tag|Carte / pos.",
        "allocations",
        8
      ],
      [
        "URL et type MIME",
        "ID média|URL|MIME",
        "assetUrls",
        8
      ],
      [
        "Statut de publication",
        "ID média|Statut natif|Éligibilité",
        "assetStatus",
        8
      ],
      [
        "Droits et licences",
        "ID média|Droits|Licence",
        "assetRights",
        8
      ],
      [
        "Expiration des droits",
        "ID média|Échéance|État",
        "assetExpiry",
        8
      ],
      [
        "Affectation aux cartes",
        "Tag|Carte|Position|ID média",
        "assetCards",
        8
      ],
      [
        "Remplacement des actifs",
        "Ancien ID|Nouveau ID|Motif|Date",
        "manual",
        8
      ],
      [
        "Traçabilité opérationnelle",
        "Réf.|Opérateur|Date|Observation",
        "manual",
        8
      ]
    ]
  },
  {
    "id": "PS-FOT-08",
    "title": "Fiche technique de production visuelle",
    "sections": [
      [
        "Identité du monde",
        "Monde|Identité native",
        "fallback",
        4
      ],
      [
        "Brief de production",
        "Tag|Objectif|Cible|Échéance",
        "manual",
        6
      ],
      [
        "Référentiel des onze formats",
        "ID|Format|Dimensions|Cartes",
        "formats",
        11
      ],
      [
        "Référentiel des vingt effets",
        "ID|Effet|ID|Effet",
        "effects",
        10
      ],
      [
        "Déclinaisons linguistiques",
        "Langue|Fichier|Texte|Contrôle",
        "languages",
        4
      ],
      [
        "Dimensions et cadrage",
        "Tag|Format|Dimensions|Cartes",
        "production",
        7
      ],
      [
        "Lisibilité desktop/mobile",
        "Appareil|Contraste|Cadrage|État",
        "manual",
        7
      ],
      [
        "Contrôle de conformité",
        "Réf.|Point de contrôle|État|Suite",
        "manual",
        7
      ],
      [
        "Livraison Media Vault",
        "ID média|Fichier|Date|État",
        "manual",
        7
      ]
    ]
  },
  {
    "id": "PS-FOT-09",
    "title": "Régulation & arbitrage commercial",
    "sections": [
      [
        "Situation de régulation",
        "Monde|Inscrits|Gagnants|Réservés",
        "occupancy",
        5
      ],
      [
        "Campagnes concurrentes",
        "Monde / slot|Gagnant|Concurrents",
        "conflicts",
        8
      ],
      [
        "Priorités 0–1000",
        "Monde|Tag|Priorité|Slot",
        "priorities",
        8
      ],
      [
        "Départage chronologique",
        "Ordre|Règle",
        "rules",
        5
      ],
      [
        "Versions et concurrence",
        "Monde|Tag|Version|État",
        "versions",
        8
      ],
      [
        "Récurrences",
        "Mode|Règle UTC",
        "recurrence",
        4
      ],
      [
        "Diffusion immédiate",
        "Monde|Tag|Début|Priorité",
        "immediate",
        8
      ],
      [
        "Retour au contenu natif",
        "Monde|Slot|Fallback prévu",
        "fallbackSlots",
        8
      ],
      [
        "Décisions opérationnelles",
        "Réf.|Décision|Opérateur|Suite",
        "manual",
        8
      ]
    ]
  },
  {
    "id": "PS-FOT-10",
    "title": "Inspection publique & incidents",
    "sections": [
      [
        "Identification du contrôle",
        "Date UTC|Opérateur|Période|Référence",
        "identity",
        4
      ],
      [
        "Inspection desktop",
        "Monde|Page|Slot|Résultat",
        "desktop",
        8
      ],
      [
        "Inspection mobile",
        "Monde|Page|Slot|Résultat",
        "mobile",
        8
      ],
      [
        "Contrôle FR/EN/AR",
        "Monde|Page|Langue|Résultat",
        "localeCheck",
        8
      ],
      [
        "Présence des emplacements",
        "Monde|Page / slot|Appareil|État observé",
        "observations",
        8
      ],
      [
        "Contrôle des logos",
        "Monde|Tag prévu|Logo observé|État",
        "logoCheck",
        5
      ],
      [
        "Médias et mouvements",
        "Tag|Effet|Cycle|Observation",
        "motionCheck",
        8
      ],
      [
        "Registre des incidents",
        "Réf.|Anomalie|Action|État",
        "incidents",
        8
      ],
      [
        "Correction et clôture",
        "Réf.|Correction|Contrôle|Clôture",
        "manual",
        8
      ]
    ]
  }
]
