export const REPORTS=[
  {
    "id": "01",
    "code": "SITREP",
    "title": "Situation mondiale des audiences",
    "sections": [
      "Identification et période",
      "Carte mondiale des audiences",
      "Indicateurs des trois populations",
      "Répartition continentale",
      "Classement des pays avec drapeaux",
      "Évolution temporelle",
      "Comparaison de périodes",
      "Couverture géographique",
      "Alertes et situation technique"
    ]
  },
  {
    "id": "02",
    "code": "GEO",
    "title": "Atlas géographique & territoires",
    "sections": [
      "Carte mondiale principale",
      "Cartes continentales",
      "Registre pays / territoires",
      "Classement géographique",
      "Densité des cellules observées",
      "Villes et régions disponibles",
      "Variations par territoire",
      "Localisations non résolues",
      "Qualité de géolocalisation"
    ]
  },
  {
    "id": "03",
    "code": "DISPATCH",
    "title": "Dispatch des audiences · 24 heures UTC",
    "sections": [
      "Situation du jour",
      "Grille horaire 00–23 h",
      "Carte géographique du jour",
      "Requêtes serveur par heure",
      "Signaux de page par heure",
      "Sessions observées par heure",
      "Pays dominants et drapeaux",
      "Pics et variations",
      "Main courante opérationnelle"
    ]
  },
  {
    "id": "04",
    "code": "TREND",
    "title": "Intelligence temporelle & comparaisons",
    "sections": [
      "Périodes et référence",
      "Calendrier des observations",
      "Évolution des requêtes",
      "Évolution des sessions",
      "Carte des variations géographiques",
      "Évolution par pays",
      "Comparaison des périodes",
      "Saisonnalité observable",
      "Limites historiques"
    ]
  },
  {
    "id": "05",
    "code": "VISITOR",
    "title": "Registre des visiteurs & sessions",
    "sections": [
      "Population et couverture",
      "Carte d'origine des sessions",
      "Registre des sessions pseudonymisées",
      "Clés visiteurs observées",
      "Visiteurs connus / anonymes",
      "Sessions actives au relevé",
      "Appareils et navigateurs",
      "Durées et engagements",
      "Qualité et limites de l'échantillon"
    ]
  },
  {
    "id": "06",
    "code": "ACQ",
    "title": "Acquisition & provenance du trafic",
    "sections": [
      "Périmètre d'attribution",
      "Carte géographique des acquisitions",
      "Sources / supports",
      "Domaines référents",
      "Campagnes identifiées",
      "Premiers contacts",
      "Derniers contacts",
      "Pages d'entrée",
      "Attribution inconnue et couverture"
    ]
  },
  {
    "id": "07",
    "code": "FLOW",
    "title": "Navigation & parcours numériques",
    "sections": [
      "Carte des sessions sélectionnées",
      "Classement des routes",
      "Pages d'entrée et de sortie",
      "Transitions entre routes",
      "Parcours produits",
      "Parcours services",
      "Parcours Academy et B2B",
      "Recherche et interactions",
      "Engagement et abandons observés"
    ]
  },
  {
    "id": "08",
    "code": "COM",
    "title": "Intelligence commerciale & intentions",
    "sections": [
      "Carte des signaux commerciaux",
      "Intentions observées",
      "Paniers et checkout",
      "Commandes signalées",
      "Réservations et demandes",
      "Parcours SANILA / démonstrations",
      "Ventilation par pays",
      "Ventilation par source",
      "Distinction télémétrie / ventes réelles"
    ]
  },
  {
    "id": "09",
    "code": "TECH",
    "title": "Performance, friction & risques",
    "sections": [
      "Carte géographique des incidents",
      "Erreurs JavaScript",
      "Échecs API",
      "Ressources indisponibles",
      "Clics sans réponse et répétés",
      "Formulaires invalides",
      "LCP / INP / latences",
      "Routes et appareils affectés",
      "Actions correctives"
    ]
  },
  {
    "id": "10",
    "code": "QAR",
    "title": "Qualité des données & continuité X-Ray",
    "sections": [
      "Autorités de collecte",
      "Couverture temporelle",
      "Requêtes / signaux / sessions",
      "Carte des pays non résolus",
      "Disponibilité des agrégats",
      "Fraîcheur des derniers événements",
      "Registre et échantillonnage",
      "Incidents et rapprochement",
      "Preuves et consignes de reprise"
    ]
  }
] as const;
export type ReportId=typeof REPORTS[number]['id'];
