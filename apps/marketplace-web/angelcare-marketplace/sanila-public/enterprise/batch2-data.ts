import type {Batch2Route} from './design'
export type Batch2Data={tag:string;title:string;lead:string;headline:string;icon:string;metrics:[string,string][];tabs:string[];columns:string[];rows:string[][];related:string[];roles:number[];banner:string;examples:[string,string,string][];asset:string}
export const BATCH2_DATA:Record<Batch2Route,Batch2Data>={
  "transport": {
    "tag": "MODULE TRANSPORT",
    "title": "Transport scolaire maîtrisé de bout en bout.",
    "lead": "Organisez circuits, arrêts, véhicules, chauffeurs et affectations des élèves. Gardez le contexte des incidents et des notifications.",
    "headline": "Un pilotage unifié de tout votre transport scolaire.",
    "icon": "bus",
    "metrics": [
      [
        "Circuits",
        "18"
      ],
      [
        "Arrêts",
        "42"
      ],
      [
        "Élèves affectés",
        "148"
      ],
      [
        "Véhicules",
        "12"
      ],
      [
        "Chauffeurs",
        "12"
      ],
      [
        "Incidents à suivre",
        "3"
      ]
    ],
    "tabs": [
      "Circuits",
      "Affectations",
      "Ramassage",
      "Incidents"
    ],
    "columns": [
      "Circuit",
      "Véhicule / arrêt",
      "Situation"
    ],
    "rows": [
      [
        "C01",
        "BUS-01 · Arrêt A",
        "Préparé"
      ],
      [
        "C02",
        "BUS-02 · Arrêt B",
        "Affecté"
      ],
      [
        "C03",
        "BUS-03 · Arrêt C",
        "À vérifier"
      ],
      [
        "C04",
        "BUS-04 · Arrêt D",
        "En suivi"
      ]
    ],
    "related": [
      "presences",
      "communication",
      "rapports"
    ],
    "roles": [
      0,
      1,
      3,
      4
    ],
    "banner": "Sécurité et traçabilité à chaque étape.",
    "examples": [
      [
        "Planification des circuits",
        "Définissez les parcours et les arrêts.",
        "bus"
      ],
      [
        "Contrôle des affectations",
        "Reliez les élèves aux circuits et aux responsables.",
        "users"
      ],
      [
        "Information des familles",
        "Consultez les notifications disponibles.",
        "message"
      ],
      [
        "Gestion des incidents",
        "Documentez les exceptions et leur suivi.",
        "alert"
      ]
    ],
    "asset": "school"
  },
  "communication": {
    "tag": "MODULE COMMUNICATION",
    "title": "Communication institutionnelle claire, fluide et traçable.",
    "lead": "Centralisez les messages et notifications dans leur contexte : établissement, classes, familles et équipes.",
    "headline": "Pilotez vos communications au sein d’un espace unifié.",
    "icon": "message",
    "metrics": [
      [
        "Messages",
        "356"
      ],
      [
        "Notifications",
        "42"
      ],
      [
        "Destinataires",
        "148"
      ],
      [
        "Situations à suivre",
        "7"
      ],
      [
        "Groupes",
        "12"
      ],
      [
        "Historique",
        "Disponible"
      ]
    ],
    "tabs": [
      "Messages",
      "Destinataires",
      "Notifications",
      "Historique"
    ],
    "columns": [
      "Communication",
      "Destinataires",
      "État"
    ],
    "rows": [
      [
        "Réunion de rentrée",
        "Parents · Classe A",
        "Diffusée"
      ],
      [
        "Information de classe",
        "Familles · Classe B",
        "Préparée"
      ],
      [
        "Modification de circuit",
        "Familles concernées",
        "À suivre"
      ],
      [
        "Message institutionnel",
        "Personnel",
        "Archivé"
      ]
    ],
    "related": [
      "presences",
      "reclamations",
      "admissions"
    ],
    "roles": [
      0,
      1,
      2,
      4
    ],
    "banner": "Traçabilité et gouvernance de la communication.",
    "examples": [
      [
        "Annonce institutionnelle",
        "Structurez une information destinée aux familles.",
        "message"
      ],
      [
        "Notification",
        "Reliez l’information à son contexte.",
        "calendar"
      ],
      [
        "Échange famille-école",
        "Consultez les échanges autorisés.",
        "users"
      ],
      [
        "Suivi d’une préoccupation",
        "Orientez le sujet vers une réclamation.",
        "alert"
      ]
    ],
    "asset": "school"
  },
  "bibliotheque": {
    "tag": "MODULE BIBLIOTHÈQUE",
    "title": "La bibliothèque scolaire, organisée et pilotée.",
    "lead": "Catalogue, disponibilité, prêts, retours, emprunteurs et historique dans un environnement de gestion dédié.",
    "headline": "Un pilotage complet du catalogue et de la circulation.",
    "icon": "book",
    "metrics": [
      [
        "Titres",
        "248"
      ],
      [
        "Exemplaires",
        "320"
      ],
      [
        "Prêts actifs",
        "42"
      ],
      [
        "Retours à suivre",
        "8"
      ],
      [
        "Emprunteurs",
        "126"
      ],
      [
        "Disponibles",
        "278"
      ]
    ],
    "tabs": [
      "Catalogue",
      "Prêts",
      "Retours",
      "Historique"
    ],
    "columns": [
      "Ressource",
      "Emprunteur / type",
      "Disponibilité"
    ],
    "rows": [
      [
        "Manuel de sciences",
        "Manuel",
        "Disponible"
      ],
      [
        "Livre de lecture A",
        "Élève A",
        "Prêté"
      ],
      [
        "Atlas scolaire",
        "Élève B",
        "À retourner"
      ],
      [
        "Guide de français",
        "Ressource",
        "Disponible"
      ]
    ],
    "related": [
      "pedagogie",
      "communication",
      "rapports"
    ],
    "roles": [
      0,
      1,
      2,
      5
    ],
    "banner": "Traçabilité complète des ressources éducatives.",
    "examples": [
      [
        "Recherche catalogue",
        "Identifiez une référence et sa disponibilité.",
        "book"
      ],
      [
        "Gestion des prêts",
        "Rattachez un emprunt au bon dossier.",
        "users"
      ],
      [
        "Retours",
        "Mettez à jour la circulation du document.",
        "calendar"
      ],
      [
        "Historique documentaire",
        "Retrouvez les opérations précédentes.",
        "file"
      ]
    ],
    "asset": "school"
  },
  "inventaire": {
    "tag": "MODULE INVENTAIRE",
    "title": "Pilotez vos équipements, stocks et biens sans perdre le contrôle.",
    "lead": "Centralisez articles, catégories, localisations, mouvements et risques liés aux ressources de votre établissement.",
    "headline": "Une gestion complète de vos biens, stocks et équipements.",
    "icon": "box",
    "metrics": [
      [
        "Articles",
        "684"
      ],
      [
        "Équipements",
        "158"
      ],
      [
        "Localisations",
        "12"
      ],
      [
        "Mouvements",
        "36"
      ],
      [
        "Risques",
        "8"
      ],
      [
        "À contrôler",
        "4"
      ]
    ],
    "tabs": [
      "Articles",
      "Localisations",
      "Mouvements",
      "Risques"
    ],
    "columns": [
      "Article",
      "Localisation",
      "État"
    ],
    "rows": [
      [
        "Ordinateur A",
        "Salle informatique",
        "Disponible"
      ],
      [
        "Projecteur B",
        "Classe 2",
        "Affecté"
      ],
      [
        "Mobilier C",
        "Site principal",
        "À contrôler"
      ],
      [
        "Fournitures D",
        "Réserve",
        "En stock"
      ]
    ],
    "related": [
      "finance",
      "administration",
      "rapports"
    ],
    "roles": [
      0,
      1,
      3
    ],
    "banner": "Traçabilité, contrôle et responsabilité.",
    "examples": [
      [
        "Référencer les articles",
        "Créez une référence exploitable.",
        "box"
      ],
      [
        "Localiser les équipements",
        "Reliez le bien à son contexte physique.",
        "building"
      ],
      [
        "Contrôler les stocks",
        "Consultez les risques et disponibilités.",
        "alert"
      ],
      [
        "Auditer les mouvements",
        "Retrouvez l’historique des opérations.",
        "file"
      ]
    ],
    "asset": "group"
  },
  "reclamations": {
    "tag": "MODULE RÉCLAMATIONS",
    "title": "Traitez chaque réclamation avec méthode, visibilité et confiance.",
    "lead": "Structurez les tickets, priorités, assignations, réponses et résolutions de la réception à la clôture.",
    "headline": "Un pilotage unifié de toutes vos réclamations.",
    "icon": "alert",
    "metrics": [
      [
        "Réclamations",
        "86"
      ],
      [
        "Résolues",
        "64"
      ],
      [
        "En cours",
        "18"
      ],
      [
        "À qualifier",
        "4"
      ],
      [
        "Priorités hautes",
        "3"
      ],
      [
        "Historique",
        "Disponible"
      ]
    ],
    "tabs": [
      "Tickets",
      "Priorités",
      "Assignations",
      "Audit"
    ],
    "columns": [
      "Dossier",
      "Sujet",
      "État"
    ],
    "rows": [
      [
        "REC-001",
        "Transport · arrêt",
        "En traitement"
      ],
      [
        "REC-002",
        "Dossier administratif",
        "À qualifier"
      ],
      [
        "REC-003",
        "Communication",
        "Assigné"
      ],
      [
        "REC-004",
        "Relation familles",
        "Clôturé"
      ]
    ],
    "related": [
      "communication",
      "direction",
      "rapports"
    ],
    "roles": [
      0,
      1,
      3,
      4
    ],
    "banner": "Transparence et traçabilité du traitement.",
    "examples": [
      [
        "Nouvelle réclamation",
        "Identifiez le sujet et le contexte.",
        "message"
      ],
      [
        "Suivi du dossier",
        "Consultez statut et responsabilité.",
        "file"
      ],
      [
        "Assignation",
        "Orientez le ticket vers le responsable.",
        "users"
      ],
      [
        "Clôture",
        "Documentez la résolution et l’historique.",
        "check"
      ]
    ],
    "asset": "school"
  },
  "rapports": {
    "tag": "MODULE RAPPORTS",
    "title": "Des rapports exploitables pour piloter votre établissement avec précision.",
    "lead": "Retrouvez les lectures de direction, finance, présences, académie et transport, ainsi que les exports autorisés.",
    "headline": "Un pilotage analytique complet, relié à vos opérations.",
    "icon": "chart",
    "metrics": [
      [
        "Effectif",
        "248"
      ],
      [
        "Classes",
        "12"
      ],
      [
        "Sites",
        "2"
      ],
      [
        "Rapports exemples",
        "8"
      ],
      [
        "Exports exemples",
        "6"
      ],
      [
        "Domaines",
        "13"
      ]
    ],
    "tabs": [
      "Synthèse",
      "Finance",
      "Présences",
      "Exports"
    ],
    "columns": [
      "Rapport",
      "Périmètre",
      "Restitution"
    ],
    "rows": [
      [
        "Vue direction",
        "Établissement",
        "Synthèse"
      ],
      [
        "Suivi financier",
        "Période A",
        "PDF A4"
      ],
      [
        "Présences",
        "Classes",
        "CSV/XLSX"
      ],
      [
        "Transport",
        "Site principal",
        "Historique"
      ]
    ],
    "related": [
      "direction",
      "finance",
      "presences"
    ],
    "roles": [
      0,
      1,
      2,
      3
    ],
    "banner": "Des données structurées, une visibilité sur votre établissement.",
    "examples": [
      [
        "Tableau de bord exécutif",
        "Retrouvez les lectures de direction.",
        "chart"
      ],
      [
        "Rapport financier",
        "Consultez les restitutions financières.",
        "wallet"
      ],
      [
        "Analyse des présences",
        "Examinez les données de vie scolaire.",
        "calendar"
      ],
      [
        "Exports",
        "Découvrez les formats disponibles selon les droits.",
        "file"
      ]
    ],
    "asset": "group"
  },
  "solutions": {
    "tag": "SOLUTIONS SANILA",
    "title": "Des solutions SANILA adaptées à chaque établissement.",
    "lead": "Une plateforme commune pour les crèches, écoles privées et groupes scolaires, avec des parcours adaptés à chaque organisation.",
    "headline": "Un écosystème unifié pour tous les acteurs de l’éducation.",
    "icon": "layers",
    "metrics": [
      [
        "Types d’établissement",
        "3"
      ],
      [
        "Domaines",
        "13"
      ],
      [
        "Espaces utilisateurs",
        "6"
      ],
      [
        "Organisation",
        "Multi-sites"
      ],
      [
        "Accès",
        "Par rôle"
      ],
      [
        "Mise en service",
        "Accompagnée"
      ]
    ],
    "tabs": [
      "Établissements",
      "Domaines",
      "Espaces",
      "Périmètre"
    ],
    "columns": [
      "Organisation",
      "Priorité",
      "Parcours"
    ],
    "rows": [
      [
        "Crèche Exemple",
        "Familles et présences",
        "Petite enfance"
      ],
      [
        "École Exemple",
        "Pédagogie et finance",
        "École privée"
      ],
      [
        "Groupe Exemple",
        "Gouvernance des sites",
        "Multi-sites"
      ]
    ],
    "related": [
      "direction",
      "administration",
      "finance"
    ],
    "roles": [
      0,
      1,
      2,
      3,
      4,
      5
    ],
    "banner": "Un système commun, des priorités adaptées à votre réalité.",
    "examples": [
      [
        "Crèches & maternelles",
        "Accueil, équipes et relation familles.",
        "heart"
      ],
      [
        "Écoles privées",
        "Scolarité, administration et finance.",
        "book"
      ],
      [
        "Groupes scolaires",
        "Gouvernance et contexte multi-sites.",
        "building"
      ]
    ],
    "asset": "group"
  },
  "solutions/creches-maternelles": {
    "tag": "SOLUTION CRÈCHES & MATERNELLES",
    "title": "La solution de gestion pensée pour les crèches et maternelles.",
    "lead": "Structurez le quotidien de votre établissement, les admissions, présences, équipes, paiements et relations avec les familles.",
    "headline": "Pilotez vos opérations et le suivi quotidien de chaque enfant.",
    "icon": "heart",
    "metrics": [
      [
        "Enfants",
        "58"
      ],
      [
        "Familles",
        "54"
      ],
      [
        "Groupes",
        "4"
      ],
      [
        "Équipes",
        "12"
      ],
      [
        "Présents",
        "52"
      ],
      [
        "Dossiers à suivre",
        "6"
      ]
    ],
    "tabs": [
      "Enfants",
      "Présences",
      "Familles",
      "Paiements"
    ],
    "columns": [
      "Enfant",
      "Groupe",
      "Situation"
    ],
    "rows": [
      [
        "Enfant A",
        "Petits",
        "Présent"
      ],
      [
        "Enfant B",
        "Moyens",
        "Présent"
      ],
      [
        "Enfant C",
        "Grands",
        "À suivre"
      ],
      [
        "Enfant D",
        "Petits",
        "Absent"
      ]
    ],
    "related": [
      "admissions",
      "presences",
      "communication",
      "finance"
    ],
    "roles": [
      0,
      1,
      2,
      4
    ],
    "banner": "La confiance des familles, la sérénité des équipes.",
    "examples": [
      [
        "Accueil quotidien",
        "Organisez le suivi des présences.",
        "calendar"
      ],
      [
        "Dossier enfant",
        "Reliez les informations utiles au dossier.",
        "file"
      ],
      [
        "Relation parentale",
        "Consultez les communications autorisées.",
        "message"
      ],
      [
        "Facturation",
        "Suivez les frais et paiements.",
        "wallet"
      ]
    ],
    "asset": "nursery"
  },
  "solutions/ecoles-privees": {
    "tag": "SOLUTION ÉCOLES PRIVÉES",
    "title": "La gestion complète des écoles privées, dans un seul système.",
    "lead": "Reliez la vie scolaire, les admissions, la pédagogie, les opérations financières et les relations familles dans un environnement commun.",
    "headline": "Votre établissement, sous contrôle.",
    "icon": "book",
    "metrics": [
      [
        "Élèves",
        "486"
      ],
      [
        "Classes",
        "26"
      ],
      [
        "Enseignants",
        "32"
      ],
      [
        "Sites",
        "1"
      ],
      [
        "Dossiers à suivre",
        "12"
      ],
      [
        "Domaines",
        "13"
      ]
    ],
    "tabs": [
      "Synthèse",
      "Classes",
      "Pédagogie",
      "Finance"
    ],
    "columns": [
      "Domaine",
      "Situation",
      "Suivi"
    ],
    "rows": [
      [
        "Admissions",
        "Demandes de rentrée",
        "À examiner"
      ],
      [
        "Pédagogie",
        "Évaluations",
        "En cours"
      ],
      [
        "Présences",
        "Appels des classes",
        "À suivre"
      ],
      [
        "Finance",
        "Dossiers familles",
        "À contrôler"
      ]
    ],
    "related": [
      "admissions",
      "pedagogie",
      "finance",
      "presences"
    ],
    "roles": [
      0,
      1,
      2,
      4,
      5
    ],
    "banner": "Un système unifié pour plus de contrôle et de continuité.",
    "examples": [
      [
        "Pilotage académique",
        "Reliez activités, évaluations et bulletins.",
        "book"
      ],
      [
        "Gestion des frais",
        "Factures, encaissements et soldes.",
        "wallet"
      ],
      [
        "Suivi des présences",
        "Appels, absences et justifications.",
        "calendar"
      ],
      [
        "Portail famille",
        "Accédez aux informations autorisées.",
        "users"
      ]
    ],
    "asset": "school"
  },
  "solutions/groupes-scolaires": {
    "tag": "SOLUTION GROUPES SCOLAIRES",
    "title": "Pilotez vos groupes scolaires et multi-sites avec une vision unifiée.",
    "lead": "Gouvernance centrale, standards communs, responsabilités et contexte propre à chaque établissement.",
    "headline": "Une supervision globale et multi-sites.",
    "icon": "building",
    "metrics": [
      [
        "Établissements",
        "6"
      ],
      [
        "Campus",
        "3"
      ],
      [
        "Élèves",
        "1 248"
      ],
      [
        "Personnel",
        "124"
      ],
      [
        "Domaines",
        "13"
      ],
      [
        "Espaces",
        "6"
      ]
    ],
    "tabs": [
      "Groupe",
      "Sites",
      "Gouvernance",
      "Rapports"
    ],
    "columns": [
      "Site",
      "Périmètre",
      "État"
    ],
    "rows": [
      [
        "Site Centre",
        "École primaire",
        "Configuré"
      ],
      [
        "Site Nord",
        "École privée",
        "À suivre"
      ],
      [
        "Site Sud",
        "Crèche",
        "Configuré"
      ],
      [
        "Site Est",
        "Nouveau site",
        "Préparation"
      ]
    ],
    "related": [
      "direction",
      "administration",
      "finance",
      "rapports"
    ],
    "roles": [
      0,
      1,
      3
    ],
    "banner": "Un réseau scolaire organisé, cohérent et prêt à évoluer.",
    "examples": [
      [
        "Vue groupe",
        "Retrouvez les périmètres des sites.",
        "building"
      ],
      [
        "Comparaison de périmètres",
        "Conservez le contexte local des opérations.",
        "chart"
      ],
      [
        "Déploiement progressif",
        "Préparez les sites et les responsabilités.",
        "layers"
      ],
      [
        "Reporting institutionnel",
        "Consultez les restitutions autorisées.",
        "file"
      ]
    ],
    "asset": "group"
  }
}
