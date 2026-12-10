export type BDSection=readonly [title:string,columns:string,key:string,lines:number]
export type BDFotSpec={id:string;code:string;title:string;sections:readonly BDSection[]}
export const BD_FOT:readonly BDFotSpec[]=[
  {
    "id": "BD-FOT-01",
    "code": "SITREP",
    "title": "Situation opérationnelle générale",
    "sections": [
      [
        "Identification du service / UTC",
        "Champ|Valeur",
        "identity",
        5
      ],
      [
        "Couverture des quatre familles",
        "Type|Catalogue|Attrib.|Vacantes",
        "coverage",
        5
      ],
      [
        "Références attribuées / vacantes",
        "Type|Attrib.|Vacantes|Taux %",
        "coverageRate",
        5
      ],
      [
        "Situation des règles actives",
        "Type|Actives|Attente|Fin/stop|Sans règle",
        "ruleCounts",
        5
      ],
      [
        "Santé de l’ordonnanceur",
        "Champ|Relevé",
        "health",
        5
      ],
      [
        "Bilan des commandes exécutées",
        "UTC|Commande|Cibles|Reçu",
        "receipts",
        7
      ],
      [
        "Identité visuelle en diffusion",
        "Champ|Valeur",
        "visual",
        9
      ],
      [
        "Incidents et écarts ouverts",
        "Type / UUID|État|Action",
        "exceptions",
        7
      ],
      [
        "Consignes de relève",
        "UTC|Consigne|Agent|Suite",
        "manual",
        7
      ]
    ]
  },
  {
    "id": "BD-FOT-02",
    "code": "REG",
    "title": "Registre général des références BD",
    "sections": [
      [
        "Périmètre et filtres du registre",
        "Champ|Valeur",
        "filters",
        7
      ],
      [
        "Registre · lecture et supports",
        "UUID / titre|Famille|Référence|État",
        "product",
        8
      ],
      [
        "Registre · médias et présentations",
        "UUID / titre|Famille|Référence|État",
        "service",
        8
      ],
      [
        "Registre · apprentissage et activités",
        "UUID / titre|Famille|Référence|État",
        "academy",
        8
      ],
      [
        "Registre · autres expériences",
        "UUID / titre|Famille|Référence|État",
        "b2b",
        8
      ],
      [
        "Attributions / modifications / retraits",
        "UTC / UUID|Avant|Après|Action",
        "movements",
        7
      ],
      [
        "Commande groupée",
        "Sélecteur|Réf. commune|Cibles|Résultat",
        "manual",
        5
      ],
      [
        "Rapprochement des références",
        "Type / UUID|Registre|Projection|Écart",
        "publicCompare",
        7
      ],
      [
        "Traçabilité et reprise",
        "UTC|Audit / agent|Action|Suite",
        "audit",
        7
      ]
    ]
  },
  {
    "id": "BD-FOT-03",
    "code": "MFT",
    "title": "Bordereau CSV & manifestes",
    "sections": [
      [
        "Identification du manifeste",
        "UUID|Agent|Lignes|UTC",
        "manifests",
        6
      ],
      [
        "Chronologie export / import",
        "Manifeste|Export UTC|Audit import|UTC",
        "manifestTimeline",
        6
      ],
      [
        "Périmètre des entités",
        "Manifeste / ligne|Type|UUID|Titre",
        "manifestItems",
        8
      ],
      [
        "Contrôle structurel CSV",
        "Contrôle|Règle",
        "csv",
        6
      ],
      [
        "Journal des lignes modifiées",
        "UTC / UUID|Avant|Après|Action",
        "manifestChanges",
        8
      ],
      [
        "Titres identiques et ordre des lignes",
        "Manifeste / ligne|Titre exact|Réf. exportée",
        "manifestOrder",
        8
      ],
      [
        "Rapprochement attendu / traité",
        "Manifeste|Exportées|Traitées|Modif. audit",
        "manifestTotals",
        5
      ],
      [
        "Rejets transactionnels",
        "Code / écart|Cause|Suite",
        "rejects",
        6
      ],
      [
        "Pièces justificatives et reprise",
        "UTC|Pièce / preuve|Action|Agent",
        "manual",
        6
      ]
    ]
  },
  {
    "id": "BD-FOT-04",
    "code": "CMD",
    "title": "Ordre de synchronisation catalogue",
    "sections": [
      [
        "Identification de la commande",
        "UTC|Action|Request UUID|Agent",
        "command",
        6
      ],
      [
        "Sélection des entités",
        "Batch / UUID|Type|Titre|État",
        "targets",
        8
      ],
      [
        "Groupes et formules communes",
        "Request / groupe|Sélecteur|Mode / montant|F/24h",
        "groups",
        8
      ],
      [
        "Formules individuelles",
        "Type / UUID|Formule|F/24h|Batch",
        "formulas",
        8
      ],
      [
        "Fréquence et intervalle",
        "F / 24h|Intervalle min|Règle",
        "frequency",
        6
      ],
      [
        "Début et échéance UTC",
        "Type / UUID|Début UTC|Fin UTC|Prochain",
        "due",
        8
      ],
      [
        "Contrôle des références initiales",
        "Type / UUID|Initiale|Actuelle|État",
        "initials",
        8
      ],
      [
        "Retour de commande native",
        "UTC|Commande|Cibles|Reçu",
        "receipts",
        7
      ],
      [
        "Exceptions et reprise",
        "Type / UUID|État|Action",
        "exceptions",
        7
      ]
    ]
  },
  {
    "id": "BD-FOT-05",
    "code": "REC",
    "title": "Rapprochement des lots & exécutions",
    "sections": [
      [
        "Identification batch / request UUID",
        "Request|Action|Agent|UTC",
        "commandId",
        7
      ],
      [
        "Cibles résolues au démarrage",
        "Batch / UUID|Type|Titre|État",
        "targets",
        8
      ],
      [
        "Références initiales",
        "Type / UUID|Initiale|Actuelle|État",
        "initials",
        8
      ],
      [
        "Dernières valeurs avant / après",
        "Type / UUID|Avant|Après|UTC",
        "lastValues",
        8
      ],
      [
        "Événements appliqués / manqués",
        "Type / UUID|Appliqués|Manqués|Batch",
        "events",
        8
      ],
      [
        "Reçu transactionnel",
        "UTC|Commande|Cibles|Reçu",
        "receipts",
        7
      ],
      [
        "Règles remplacées ou arrêtées",
        "Type / UUID|Batch|État|Fin UTC",
        "finished",
        7
      ],
      [
        "Contrôle de la révision publique",
        "Champ|Valeur",
        "revision",
        5
      ],
      [
        "Écarts et actions correctives",
        "Type / UUID|État|Action",
        "exceptions",
        7
      ]
    ]
  },
  {
    "id": "BD-FOT-06",
    "code": "SKD",
    "title": "Dispatch & planning 24 heures UTC",
    "sections": [
      [
        "Plan de service quotidien",
        "Champ|Valeur",
        "dayPlan",
        4
      ],
      [
        "Grille horaire 00–23 UTC",
        "UTC|Lecture P/O|Médias P/O|Apprent. P/O|Autres P/O",
        "hourGrid",
        24
      ],
      [
        "Échéances par famille",
        "Type / UUID|Début UTC|Fin UTC|Prochain",
        "due",
        8
      ],
      [
        "Fréquences et intervalles",
        "F / 24h|Intervalle min|Règle",
        "frequency",
        6
      ],
      [
        "Derniers cycles observés",
        "Type / UUID|Avant|Après|UTC",
        "lastValues",
        7
      ],
      [
        "Prochaines exécutions",
        "Type / UUID|Prochain UTC|F/24h|État",
        "next",
        7
      ],
      [
        "Événements manqués",
        "Type / UUID|Appliqués|Manqués|Batch",
        "events",
        7
      ],
      [
        "Bilan de fin de service",
        "Type|Prévus*|Ticks audités|Manqués cumulés",
        "dayTotals",
        5
      ],
      [
        "Main courante opérationnelle",
        "UTC|Écart|Action|Agent",
        "manual",
        7
      ]
    ]
  },
  {
    "id": "BD-FOT-07",
    "code": "WKR",
    "title": "Suivi hebdomadaire & échéances",
    "sections": [
      [
        "Identification de la semaine",
        "Champ|Valeur",
        "weekPlan",
        4
      ],
      [
        "Grille lundi–dimanche",
        "Jour UTC|Lecture|Médias|Apprent.|Autres",
        "weekGrid",
        7
      ],
      [
        "Situation journalière par famille",
        "Jour UTC|Type|Ticks audités|Santé historique",
        "dailyHistory",
        8
      ],
      [
        "Variations appliquées / manquées",
        "Type / UUID|Appliqués|Manqués|Batch",
        "events",
        8
      ],
      [
        "Règles à expiration prochaine",
        "Type / UUID|Début UTC|Fin UTC|Prochain",
        "expirations",
        8
      ],
      [
        "Lots remplacés / arrêtés",
        "Type / UUID|Batch|État|Fin UTC",
        "finished",
        7
      ],
      [
        "Santé hebdomadaire",
        "Champ|Relevé",
        "health",
        5
      ],
      [
        "Anomalies récurrentes",
        "Type / UUID|État|Action",
        "exceptions",
        7
      ],
      [
        "Plan opérationnel suivant",
        "Échéance|Action|Agent|État",
        "manual",
        7
      ]
    ]
  },
  {
    "id": "BD-FOT-08",
    "code": "VIS",
    "title": "Calendrier annuel des identités BD",
    "sections": [
      [
        "Configuration visuelle globale",
        "Champ|Valeur",
        "visual",
        10
      ],
      [
        "Calendrier janvier–décembre",
        "Mois|Identité / ID|Période prévue|État",
        "calendar",
        12
      ],
      [
        "Bibliothèque des pictogrammes",
        "ID|Libellé|Famille",
        "presets",
        8
      ],
      [
        "Registre des images importées",
        "Jeton image|Format|Dimensions|État",
        "images",
        5
      ],
      [
        "Référentiel des mouvements",
        "ID|Mouvement",
        "motions",
        8
      ],
      [
        "Mode permanent / période / mois",
        "Mode|Règle UTC",
        "schedules",
        4
      ],
      [
        "Contrôle technique des fichiers",
        "Critère|Exigence",
        "imageSpecs",
        5
      ],
      [
        "Journal des publications",
        "UTC|Audit / agent|Action|Suite",
        "visualAudit",
        7
      ],
      [
        "Changements hors plan",
        "UTC|Avant / après|Motif|Suite",
        "manual",
        7
      ]
    ]
  },
  {
    "id": "BD-FOT-09",
    "code": "DSN",
    "title": "Fiche technique badge & animation",
    "sections": [
      [
        "Configuration du badge natif",
        "Champ|Valeur",
        "badge",
        7
      ],
      [
        "Animation numérique sélectionnée",
        "Champ|Valeur",
        "counter",
        4
      ],
      [
        "Référentiel des cinq animations",
        "ID|Animation|Durée max",
        "animations",
        6
      ],
      [
        "Contrôle des 16 catégories de cartes",
        "Type|Réf. attendue|Réf. vue|Résultat",
        "cards",
        5
      ],
      [
        "Contrôle des fiches détail",
        "Type|Réf. attendue|Réf. vue|Résultat",
        "details",
        5
      ],
      [
        "Pictogramme et référence exacte",
        "Type / UUID|Registre|Projection|Écart",
        "publicCompare",
        7
      ],
      [
        "Stabilité des dimensions",
        "Critère|Observation|État",
        "dimensionChecks",
        6
      ],
      [
        "Lisibilité FR / EN / AR",
        "Langue|Desktop|Mobile|Observation",
        "language",
        3
      ],
      [
        "Écarts visuels et corrections",
        "UTC|Écart|Action|Preuve",
        "manual",
        7
      ]
    ]
  },
  {
    "id": "BD-FOT-10",
    "code": "QAR",
    "title": "Contrôle public, incidents & continuité",
    "sections": [
      [
        "Situation de la révision publique",
        "Champ|Valeur",
        "revision",
        5
      ],
      [
        "Rapprochement registre / résolution",
        "Type / UUID|Registre|Projection|Écart",
        "publicCompare",
        8
      ],
      [
        "Contrôle des pages publiques",
        "Surface|URL / renvoi|Résultat",
        "surfaces",
        7
      ],
      [
        "Contrôle desktop / mobile",
        "Surface|Desktop|Mobile|Preuve",
        "deviceChecks",
        7
      ],
      [
        "États natifs et exceptions",
        "État|Lecture opérationnelle",
        "states",
        8
      ],
      [
        "Santé de l’ordonnanceur",
        "Champ|Relevé",
        "health",
        5
      ],
      [
        "Journal des incidents",
        "Type / UUID|État|Action",
        "exceptions",
        7
      ],
      [
        "Preuves et résultats de contrôle",
        "UTC|Preuve|Résultat|Agent",
        "manual",
        7
      ],
      [
        "Correction / reprise / clôture",
        "UTC|Action|Responsable|Clôture",
        "manual",
        7
      ]
    ]
  }
]
