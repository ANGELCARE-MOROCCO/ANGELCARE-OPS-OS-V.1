// Shared visual catalogue and schedule contract. No external image or icon services.
export type BDPreset={id:string;label:string;group:string;emoji?:string;path?:string};
export const BD_PRESETS:BDPreset[]=[
 {
  "id": "v-arrow-left",
  "label": "Flèche gauche",
  "group": "SVG",
  "path": "M20 12H4m7-7-7 7 7 7"
 },
 {
  "id": "v-arrow-right",
  "label": "Flèche droite",
  "group": "SVG",
  "path": "M4 12h16m-7-7 7 7-7 7"
 },
 {
  "id": "v-arrow-up",
  "label": "Flèche haut",
  "group": "SVG",
  "path": "M12 20V4m-7 7 7-7 7 7"
 },
 {
  "id": "v-arrow-down",
  "label": "Flèche bas",
  "group": "SVG",
  "path": "M12 4v16m-7-7 7 7 7-7"
 },
 {
  "id": "v-chevron-left",
  "label": "Chevron gauche",
  "group": "SVG",
  "path": "M15 5 8 12l7 7"
 },
 {
  "id": "v-chevron-right",
  "label": "Chevron droit",
  "group": "SVG",
  "path": "m9 5 7 7-7 7"
 },
 {
  "id": "v-double-left",
  "label": "Double gauche",
  "group": "SVG",
  "path": "m11 5-7 7 7 7m9-14-7 7 7 7"
 },
 {
  "id": "v-double-right",
  "label": "Double droite",
  "group": "SVG",
  "path": "m4 5 7 7-7 7m9-14 7 7-7 7"
 },
 {
  "id": "v-trend-up",
  "label": "Tendance hausse",
  "group": "SVG",
  "path": "m3 18 7-7 4 4 7-10m-6 0h6v6"
 },
 {
  "id": "v-trend-down",
  "label": "Tendance baisse",
  "group": "SVG",
  "path": "m3 6 7 7 4-4 7 10m-6 0h6v-6"
 },
 {
  "id": "v-car",
  "label": "Voiture électrique",
  "group": "SVG",
  "path": "M3 11l3-6h12l3 6v8h-3v-3H6v3H3zm0 0h18M6 13h2m8 0h2"
 },
 {
  "id": "v-truck",
  "label": "Camion",
  "group": "SVG",
  "path": "M3 5h12v13H3zM15 10h4l3 4v4h-7M7 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4m12 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4"
 },
 {
  "id": "v-bus",
  "label": "Bus",
  "group": "SVG",
  "path": "M4 4h16v15H4zm0 8h16M7 15h2m6 0h2M7 19v2m10-2v2"
 },
 {
  "id": "v-bike",
  "label": "Vélo",
  "group": "SVG",
  "path": "M6 20a4 4 0 1 0 0-8 4 4 0 0 0 0 8m12 0a4 4 0 1 0 0-8 4 4 0 0 0 0 8M6 16l5-10h3m-5 5 9 5-4-10"
 },
 {
  "id": "v-plug",
  "label": "Prise électrique",
  "group": "SVG",
  "path": "M8 3v5m8-5v5M6 8h12v4a6 6 0 0 1-12 0zm6 10v4"
 },
 {
  "id": "v-bolt",
  "label": "Éclair",
  "group": "SVG",
  "path": "m13 2-9 12h7l-1 8 10-13h-7z"
 },
 {
  "id": "v-battery",
  "label": "Batterie",
  "group": "SVG",
  "path": "M3 7h17v10H3zm17 3h2v4h-2M6 10v4m4-4v4m4-4v4"
 },
 {
  "id": "v-charger",
  "label": "Borne recharge",
  "group": "SVG",
  "path": "M4 3h10v18H4zm2 3h6v6H6zm8 8h2v3a3 3 0 0 0 6 0v-7l-3-3M2 21h14"
 },
 {
  "id": "v-road",
  "label": "Route",
  "group": "SVG",
  "path": "M8 3 3 21m13-18 5 18M12 3v3m0 4v4m0 4v3"
 },
 {
  "id": "v-pin",
  "label": "Localisation",
  "group": "SVG",
  "path": "M20 9c0 6-8 13-8 13S4 15 4 9a8 8 0 0 1 16 0zm-8 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6"
 },
 {
  "id": "v-globe",
  "label": "Monde",
  "group": "SVG",
  "path": "M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0M2 12h20M12 2c6 6 6 14 0 20M12 2c-6 6-6 14 0 20"
 },
 {
  "id": "v-leaf",
  "label": "Écologie",
  "group": "SVG",
  "path": "M20 3C6 3 2 9 5 16c7 8 16 0 15-13zM3 21l13-13"
 },
 {
  "id": "v-sun",
  "label": "Soleil",
  "group": "SVG",
  "path": "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10m0-5v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"
 },
 {
  "id": "v-moon",
  "label": "Lune",
  "group": "SVG",
  "path": "M20 15A9 9 0 1 1 9 4a8 8 0 0 0 11 11z"
 },
 {
  "id": "v-snow",
  "label": "Flocon",
  "group": "SVG",
  "path": "M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3"
 },
 {
  "id": "v-cloud",
  "label": "Nuage",
  "group": "SVG",
  "path": "M5 18a4 4 0 1 1 1-8 6 6 0 0 1 12 1 4 4 0 1 1 1 7z"
 },
 {
  "id": "v-rain",
  "label": "Pluie",
  "group": "SVG",
  "path": "M5 13a4 4 0 1 1 1-8 6 6 0 0 1 12 1 4 4 0 1 1 1 7zM8 16l-2 4m7-4-2 4m7-4-2 4"
 },
 {
  "id": "v-flame",
  "label": "Flamme",
  "group": "SVG",
  "path": "M12 2c4 6 0 7 5 10 2-1 2-3 2-3 7 13-17 18-15 4 0-4 5-5 8-11z"
 },
 {
  "id": "v-star",
  "label": "Étoile",
  "group": "SVG",
  "path": "m12 2 3 7 8 1-6 5 2 7-7-4-7 4 2-7-6-5 8-1z"
 },
 {
  "id": "v-heart",
  "label": "Cœur",
  "group": "SVG",
  "path": "M12 21 3 12C-3 4 8-1 12 7c4-8 15-3 9 5z"
 },
 {
  "id": "v-check",
  "label": "Validation",
  "group": "SVG",
  "path": "m4 12 5 5L20 6"
 },
 {
  "id": "v-cross",
  "label": "Croix",
  "group": "SVG",
  "path": "m5 5 14 14M19 5 5 19"
 },
 {
  "id": "v-plus",
  "label": "Plus",
  "group": "SVG",
  "path": "M12 4v16M4 12h16"
 },
 {
  "id": "v-minus",
  "label": "Moins",
  "group": "SVG",
  "path": "M4 12h16"
 },
 {
  "id": "v-circle",
  "label": "Cercle",
  "group": "SVG",
  "path": "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20"
 },
 {
  "id": "v-square",
  "label": "Carré",
  "group": "SVG",
  "path": "M3 3h18v18H3z"
 },
 {
  "id": "v-diamond",
  "label": "Losange",
  "group": "SVG",
  "path": "m12 2 10 10-10 10L2 12z"
 },
 {
  "id": "v-triangle",
  "label": "Triangle",
  "group": "SVG",
  "path": "m12 3 10 18H2z"
 },
 {
  "id": "v-flag",
  "label": "Drapeau",
  "group": "SVG",
  "path": "M4 22V3c5-4 10 4 16 0v10c-6 4-11-4-16 0"
 },
 {
  "id": "v-tag",
  "label": "Étiquette",
  "group": "SVG",
  "path": "M3 3h9l10 10-9 9L3 12zm5 3h.01"
 },
 {
  "id": "v-gift",
  "label": "Cadeau",
  "group": "SVG",
  "path": "M3 9h18v4H3zm2 4v9h14v-9M12 9v13M12 9C0 8 7-3 12 9c5-12 12-1 0 0"
 },
 {
  "id": "v-percent",
  "label": "Pourcentage",
  "group": "SVG",
  "path": "M4 20 20 4M7 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8m10 10a4 4 0 1 0 0 8 4 4 0 0 0 0-8"
 },
 {
  "id": "v-clock",
  "label": "Horloge",
  "group": "SVG",
  "path": "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m0 4v6l4 2"
 },
 {
  "id": "v-calendar",
  "label": "Calendrier",
  "group": "SVG",
  "path": "M3 5h18v16H3zm0 5h18M7 2v6m10-6v6"
 },
 {
  "id": "v-shield",
  "label": "Bouclier",
  "group": "SVG",
  "path": "m12 2 9 4v7c0 5-9 9-9 9s-9-4-9-9V6z"
 },
 {
  "id": "v-lock",
  "label": "Verrou",
  "group": "SVG",
  "path": "M5 10h14v12H5zm3 0V6a4 4 0 0 1 8 0v4M12 15v3"
 },
 {
  "id": "v-key",
  "label": "Clé",
  "group": "SVG",
  "path": "M9 15a6 6 0 1 1 6-6l7 7-3 3-2-2-2 2-2-2-2 2z"
 },
 {
  "id": "v-tool",
  "label": "Outil",
  "group": "SVG",
  "path": "M21 3a7 7 0 0 1-8 9L5 21l-3-3 9-8a7 7 0 0 1 9-8l-4 4 2 2z"
 },
 {
  "id": "v-store",
  "label": "Boutique",
  "group": "SVG",
  "path": "M3 9 5 3h14l2 6v3H3zm2 3v10h14V12M9 22v-7h6v7"
 },
 {
  "id": "v-box",
  "label": "Colis",
  "group": "SVG",
  "path": "m3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 5 9-5m-9 5v9"
 },
 {
  "id": "v-cart",
  "label": "Panier",
  "group": "SVG",
  "path": "M2 3h3l3 13h12l2-10H6m3 15h.01m10 0h.01"
 },
 {
  "id": "v-trophy",
  "label": "Trophée",
  "group": "SVG",
  "path": "M7 3h10v9a5 5 0 0 1-10 0zm0 2H3v4a4 4 0 0 0 4 4m10-8h4v4a4 4 0 0 1-4 4m-5 4v5m-5 0h10"
 },
 {
  "id": "v-crown",
  "label": "Couronne",
  "group": "SVG",
  "path": "m2 5 5 5 5-8 5 8 5-5-3 15H5z"
 },
 {
  "id": "v-target",
  "label": "Cible",
  "group": "SVG",
  "path": "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m0 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10m0 3v4"
 },
 {
  "id": "v-wave",
  "label": "Onde",
  "group": "SVG",
  "path": "M2 12c4-12 8 12 12 0s6-8 8 0"
 },
 {
  "id": "v-rocket",
  "label": "Fusée",
  "group": "SVG",
  "path": "M21 3c-8 0-12 4-14 12l3 3C18 16 22 11 21 3zm-7 6h.01M7 15l-5 2 5 5 3-4M9 7 3 8l3 4"
 },
 {
  "id": "v-sparkles",
  "label": "Étincelles",
  "group": "SVG",
  "path": "m12 2 2 7 8 3-8 2-2 8-3-8-7-2 7-3z"
 },
 {
  "id": "v-network",
  "label": "Réseau",
  "group": "SVG",
  "path": "M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6M5 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6m14 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6M12 9v3m-7 3 7-3 7 3"
 },
 {
  "id": "v-link",
  "label": "Lien",
  "group": "SVG",
  "path": "M10 7 13 4a5 5 0 0 1 7 7l-3 3m-3 3-3 3a5 5 0 0 1-7-7l3-3m1 6 8-8"
 },
 {
  "id": "v-handshake",
  "label": "Partenariat",
  "group": "SVG",
  "path": "m2 9 5-5 5 3 5-3 5 5-7 10-3-2-2 2-8-8zm5-5 6 6-3 3m5 6-5-5"
 },
 {
  "id": "v-bell",
  "label": "Cloche",
  "group": "SVG",
  "path": "M3 17h18l-3-4V9a6 6 0 0 0-12 0v4zm6 3a3 3 0 0 0 6 0"
 },
 {
  "id": "v-megaphone",
  "label": "Annonce",
  "group": "SVG",
  "path": "M3 9h5l13-5v16L8 15H3zm5 6 3 6H7l-3-6"
 },
 {
  "id": "v-ticket",
  "label": "Billet",
  "group": "SVG",
  "path": "M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4zm12 1v3m0 3v3m0 3v1"
 },
 {
  "id": "v-bookmark",
  "label": "Favori",
  "group": "SVG",
  "path": "M5 3h14v19l-7-5-7 5z"
 },
 {
  "id": "e-mobility-01",
  "label": "Voiture",
  "group": "Mobilité",
  "emoji": "🚗"
 },
 {
  "id": "e-mobility-02",
  "label": "SUV",
  "group": "Mobilité",
  "emoji": "🚙"
 },
 {
  "id": "e-mobility-03",
  "label": "Course",
  "group": "Mobilité",
  "emoji": "🏎️"
 },
 {
  "id": "e-mobility-04",
  "label": "Taxi",
  "group": "Mobilité",
  "emoji": "🚕"
 },
 {
  "id": "e-mobility-05",
  "label": "Minibus",
  "group": "Mobilité",
  "emoji": "🚐"
 },
 {
  "id": "e-mobility-06",
  "label": "Bus",
  "group": "Mobilité",
  "emoji": "🚌"
 },
 {
  "id": "e-mobility-07",
  "label": "Trolleybus",
  "group": "Mobilité",
  "emoji": "🚎"
 },
 {
  "id": "e-mobility-08",
  "label": "Camion",
  "group": "Mobilité",
  "emoji": "🚚"
 },
 {
  "id": "e-mobility-09",
  "label": "Semi-remorque",
  "group": "Mobilité",
  "emoji": "🚛"
 },
 {
  "id": "e-mobility-10",
  "label": "Tracteur",
  "group": "Mobilité",
  "emoji": "🚜"
 },
 {
  "id": "e-mobility-11",
  "label": "Moto",
  "group": "Mobilité",
  "emoji": "🏍️"
 },
 {
  "id": "e-mobility-12",
  "label": "Scooter",
  "group": "Mobilité",
  "emoji": "🛵"
 },
 {
  "id": "e-mobility-13",
  "label": "Vélo",
  "group": "Mobilité",
  "emoji": "🚲"
 },
 {
  "id": "e-mobility-14",
  "label": "Trottinette",
  "group": "Mobilité",
  "emoji": "🛴"
 },
 {
  "id": "e-mobility-15",
  "label": "Pickup",
  "group": "Mobilité",
  "emoji": "🛻"
 },
 {
  "id": "e-mobility-16",
  "label": "Police",
  "group": "Mobilité",
  "emoji": "🚓"
 },
 {
  "id": "e-mobility-17",
  "label": "Ambulance",
  "group": "Mobilité",
  "emoji": "🚑"
 },
 {
  "id": "e-mobility-18",
  "label": "Pompiers",
  "group": "Mobilité",
  "emoji": "🚒"
 },
 {
  "id": "e-mobility-19",
  "label": "Train",
  "group": "Mobilité",
  "emoji": "🚂"
 },
 {
  "id": "e-mobility-20",
  "label": "TGV",
  "group": "Mobilité",
  "emoji": "🚄"
 },
 {
  "id": "e-mobility-21",
  "label": "Métro",
  "group": "Mobilité",
  "emoji": "🚇"
 },
 {
  "id": "e-mobility-22",
  "label": "Rail",
  "group": "Mobilité",
  "emoji": "🚆"
 },
 {
  "id": "e-mobility-23",
  "label": "Tram",
  "group": "Mobilité",
  "emoji": "🚊"
 },
 {
  "id": "e-mobility-24",
  "label": "Avion",
  "group": "Mobilité",
  "emoji": "✈️"
 },
 {
  "id": "e-mobility-25",
  "label": "Décollage",
  "group": "Mobilité",
  "emoji": "🛫"
 },
 {
  "id": "e-mobility-26",
  "label": "Hélicoptère",
  "group": "Mobilité",
  "emoji": "🚁"
 },
 {
  "id": "e-mobility-27",
  "label": "Fusée",
  "group": "Mobilité",
  "emoji": "🚀"
 },
 {
  "id": "e-mobility-28",
  "label": "Ferry",
  "group": "Mobilité",
  "emoji": "⛴️"
 },
 {
  "id": "e-mobility-29",
  "label": "Bateau",
  "group": "Mobilité",
  "emoji": "🛥️"
 },
 {
  "id": "e-mobility-30",
  "label": "Autoroute",
  "group": "Mobilité",
  "emoji": "🛣️"
 },
 {
  "id": "e-mobility-31",
  "label": "Voie ferrée",
  "group": "Mobilité",
  "emoji": "🛤️"
 },
 {
  "id": "e-mobility-32",
  "label": "Station",
  "group": "Mobilité",
  "emoji": "⛽"
 },
 {
  "id": "e-mobility-33",
  "label": "Feu",
  "group": "Mobilité",
  "emoji": "🚦"
 },
 {
  "id": "e-mobility-34",
  "label": "Travaux",
  "group": "Mobilité",
  "emoji": "🚧"
 },
 {
  "id": "e-mobility-35",
  "label": "Parking",
  "group": "Mobilité",
  "emoji": "🅿️"
 },
 {
  "id": "e-mobility-36",
  "label": "Roue",
  "group": "Mobilité",
  "emoji": "🛞"
 },
 {
  "id": "e-mobility-37",
  "label": "Boussole",
  "group": "Mobilité",
  "emoji": "🧭"
 },
 {
  "id": "e-mobility-38",
  "label": "Carte",
  "group": "Mobilité",
  "emoji": "🗺️"
 },
 {
  "id": "e-mobility-39",
  "label": "Position",
  "group": "Mobilité",
  "emoji": "📍"
 },
 {
  "id": "e-mobility-40",
  "label": "Batterie",
  "group": "Mobilité",
  "emoji": "🔋"
 },
 {
  "id": "e-mobility-41",
  "label": "Prise",
  "group": "Mobilité",
  "emoji": "🔌"
 },
 {
  "id": "e-mobility-42",
  "label": "Énergie",
  "group": "Mobilité",
  "emoji": "⚡"
 },
 {
  "id": "e-arrows-01",
  "label": "Gauche",
  "group": "Flèches",
  "emoji": "⬅️"
 },
 {
  "id": "e-arrows-02",
  "label": "Droite",
  "group": "Flèches",
  "emoji": "➡️"
 },
 {
  "id": "e-arrows-03",
  "label": "Haut",
  "group": "Flèches",
  "emoji": "⬆️"
 },
 {
  "id": "e-arrows-04",
  "label": "Bas",
  "group": "Flèches",
  "emoji": "⬇️"
 },
 {
  "id": "e-arrows-05",
  "label": "Nord-ouest",
  "group": "Flèches",
  "emoji": "↖️"
 },
 {
  "id": "e-arrows-06",
  "label": "Nord-est",
  "group": "Flèches",
  "emoji": "↗️"
 },
 {
  "id": "e-arrows-07",
  "label": "Sud-est",
  "group": "Flèches",
  "emoji": "↘️"
 },
 {
  "id": "e-arrows-08",
  "label": "Sud-ouest",
  "group": "Flèches",
  "emoji": "↙️"
 },
 {
  "id": "e-arrows-09",
  "label": "Horizontal",
  "group": "Flèches",
  "emoji": "↔️"
 },
 {
  "id": "e-arrows-10",
  "label": "Vertical",
  "group": "Flèches",
  "emoji": "↕️"
 },
 {
  "id": "e-arrows-11",
  "label": "Retour",
  "group": "Flèches",
  "emoji": "↩️"
 },
 {
  "id": "e-arrows-12",
  "label": "Déviation",
  "group": "Flèches",
  "emoji": "↪️"
 },
 {
  "id": "e-arrows-13",
  "label": "Remontée",
  "group": "Flèches",
  "emoji": "⤴️"
 },
 {
  "id": "e-arrows-14",
  "label": "Descente",
  "group": "Flèches",
  "emoji": "⤵️"
 },
 {
  "id": "e-arrows-15",
  "label": "Rotation",
  "group": "Flèches",
  "emoji": "🔄"
 },
 {
  "id": "e-arrows-16",
  "label": "Répétition",
  "group": "Flèches",
  "emoji": "🔁"
 },
 {
  "id": "e-arrows-17",
  "label": "Croisement",
  "group": "Flèches",
  "emoji": "🔀"
 },
 {
  "id": "e-arrows-18",
  "label": "Avance",
  "group": "Flèches",
  "emoji": "⏩"
 },
 {
  "id": "e-arrows-19",
  "label": "Recul",
  "group": "Flèches",
  "emoji": "⏪"
 },
 {
  "id": "e-arrows-20",
  "label": "Lecture",
  "group": "Flèches",
  "emoji": "▶️"
 },
 {
  "id": "e-arrows-21",
  "label": "Précédent",
  "group": "Flèches",
  "emoji": "◀️"
 },
 {
  "id": "e-arrows-22",
  "label": "Triangle haut",
  "group": "Flèches",
  "emoji": "🔺"
 },
 {
  "id": "e-arrows-23",
  "label": "Triangle bas",
  "group": "Flèches",
  "emoji": "🔻"
 },
 {
  "id": "e-arrows-24",
  "label": "Monter",
  "group": "Flèches",
  "emoji": "🔼"
 },
 {
  "id": "e-arrows-25",
  "label": "Descendre",
  "group": "Flèches",
  "emoji": "🔽"
 },
 {
  "id": "e-arrows-26",
  "label": "Suivant",
  "group": "Flèches",
  "emoji": "⏭️"
 },
 {
  "id": "e-arrows-27",
  "label": "Début",
  "group": "Flèches",
  "emoji": "⏮️"
 },
 {
  "id": "e-seasons-01",
  "label": "Soleil",
  "group": "Saisons & événements",
  "emoji": "☀️"
 },
 {
  "id": "e-seasons-02",
  "label": "Éclaircie",
  "group": "Saisons & événements",
  "emoji": "🌤️"
 },
 {
  "id": "e-seasons-03",
  "label": "Nuages",
  "group": "Saisons & événements",
  "emoji": "⛅"
 },
 {
  "id": "e-seasons-04",
  "label": "Averse",
  "group": "Saisons & événements",
  "emoji": "🌦️"
 },
 {
  "id": "e-seasons-05",
  "label": "Pluie",
  "group": "Saisons & événements",
  "emoji": "🌧️"
 },
 {
  "id": "e-seasons-06",
  "label": "Orage",
  "group": "Saisons & événements",
  "emoji": "⛈️"
 },
 {
  "id": "e-seasons-07",
  "label": "Neige",
  "group": "Saisons & événements",
  "emoji": "🌨️"
 },
 {
  "id": "e-seasons-08",
  "label": "Flocon",
  "group": "Saisons & événements",
  "emoji": "❄️"
 },
 {
  "id": "e-seasons-09",
  "label": "Bonhomme de neige",
  "group": "Saisons & événements",
  "emoji": "☃️"
 },
 {
  "id": "e-seasons-10",
  "label": "Vent",
  "group": "Saisons & événements",
  "emoji": "🌬️"
 },
 {
  "id": "e-seasons-11",
  "label": "Arc-en-ciel",
  "group": "Saisons & événements",
  "emoji": "🌈"
 },
 {
  "id": "e-seasons-12",
  "label": "Lune",
  "group": "Saisons & événements",
  "emoji": "🌙"
 },
 {
  "id": "e-seasons-13",
  "label": "Pleine lune",
  "group": "Saisons & événements",
  "emoji": "🌕"
 },
 {
  "id": "e-seasons-14",
  "label": "Étoile",
  "group": "Saisons & événements",
  "emoji": "⭐"
 },
 {
  "id": "e-seasons-15",
  "label": "Étoile brillante",
  "group": "Saisons & événements",
  "emoji": "🌟"
 },
 {
  "id": "e-seasons-16",
  "label": "Étincelles",
  "group": "Saisons & événements",
  "emoji": "✨"
 },
 {
  "id": "e-seasons-17",
  "label": "Feu",
  "group": "Saisons & événements",
  "emoji": "🔥"
 },
 {
  "id": "e-seasons-18",
  "label": "Eau",
  "group": "Saisons & événements",
  "emoji": "💧"
 },
 {
  "id": "e-seasons-19",
  "label": "Vague",
  "group": "Saisons & événements",
  "emoji": "🌊"
 },
 {
  "id": "e-seasons-20",
  "label": "Pousse",
  "group": "Saisons & événements",
  "emoji": "🌱"
 },
 {
  "id": "e-seasons-21",
  "label": "Herbe",
  "group": "Saisons & événements",
  "emoji": "🌿"
 },
 {
  "id": "e-seasons-22",
  "label": "Feuille",
  "group": "Saisons & événements",
  "emoji": "🍃"
 },
 {
  "id": "e-seasons-23",
  "label": "Trèfle",
  "group": "Saisons & événements",
  "emoji": "🍀"
 },
 {
  "id": "e-seasons-24",
  "label": "Tulipe",
  "group": "Saisons & événements",
  "emoji": "🌷"
 },
 {
  "id": "e-seasons-25",
  "label": "Printemps",
  "group": "Saisons & événements",
  "emoji": "🌸"
 },
 {
  "id": "e-seasons-26",
  "label": "Hibiscus",
  "group": "Saisons & événements",
  "emoji": "🌺"
 },
 {
  "id": "e-seasons-27",
  "label": "Tournesol",
  "group": "Saisons & événements",
  "emoji": "🌻"
 },
 {
  "id": "e-seasons-28",
  "label": "Marguerite",
  "group": "Saisons & événements",
  "emoji": "🌼"
 },
 {
  "id": "e-seasons-29",
  "label": "Palmier",
  "group": "Saisons & événements",
  "emoji": "🌴"
 },
 {
  "id": "e-seasons-30",
  "label": "Cactus",
  "group": "Saisons & événements",
  "emoji": "🌵"
 },
 {
  "id": "e-seasons-31",
  "label": "Érable",
  "group": "Saisons & événements",
  "emoji": "🍁"
 },
 {
  "id": "e-seasons-32",
  "label": "Automne",
  "group": "Saisons & événements",
  "emoji": "🍂"
 },
 {
  "id": "e-seasons-33",
  "label": "Champignon",
  "group": "Saisons & événements",
  "emoji": "🍄"
 },
 {
  "id": "e-seasons-34",
  "label": "Sapin",
  "group": "Saisons & événements",
  "emoji": "🌲"
 },
 {
  "id": "e-seasons-35",
  "label": "Arbre",
  "group": "Saisons & événements",
  "emoji": "🌳"
 },
 {
  "id": "e-seasons-36",
  "label": "Noël",
  "group": "Saisons & événements",
  "emoji": "🎄"
 },
 {
  "id": "e-seasons-37",
  "label": "Père Noël",
  "group": "Saisons & événements",
  "emoji": "🎅"
 },
 {
  "id": "e-seasons-38",
  "label": "Hiver",
  "group": "Saisons & événements",
  "emoji": "⛄"
 },
 {
  "id": "e-seasons-39",
  "label": "Halloween",
  "group": "Saisons & événements",
  "emoji": "🎃"
 },
 {
  "id": "e-seasons-40",
  "label": "Pâques",
  "group": "Saisons & événements",
  "emoji": "🐣"
 },
 {
  "id": "e-seasons-41",
  "label": "Œuf",
  "group": "Saisons & événements",
  "emoji": "🥚"
 },
 {
  "id": "e-seasons-42",
  "label": "Feu d’artifice",
  "group": "Saisons & événements",
  "emoji": "🎆"
 },
 {
  "id": "e-seasons-43",
  "label": "Cierge magique",
  "group": "Saisons & événements",
  "emoji": "🎇"
 },
 {
  "id": "e-seasons-44",
  "label": "Confettis",
  "group": "Saisons & événements",
  "emoji": "🎊"
 },
 {
  "id": "e-seasons-45",
  "label": "Fête",
  "group": "Saisons & événements",
  "emoji": "🎉"
 },
 {
  "id": "e-seasons-46",
  "label": "Cadeau",
  "group": "Saisons & événements",
  "emoji": "🎁"
 },
 {
  "id": "e-seasons-47",
  "label": "Anniversaire",
  "group": "Saisons & événements",
  "emoji": "🎂"
 },
 {
  "id": "e-seasons-48",
  "label": "Ballon",
  "group": "Saisons & événements",
  "emoji": "🎈"
 },
 {
  "id": "e-seasons-49",
  "label": "Cœur cadeau",
  "group": "Saisons & événements",
  "emoji": "💝"
 },
 {
  "id": "e-seasons-50",
  "label": "Bougie",
  "group": "Saisons & événements",
  "emoji": "🕯️"
 },
 {
  "id": "e-seasons-51",
  "label": "Planète",
  "group": "Saisons & événements",
  "emoji": "🌍"
 },
 {
  "id": "e-seasons-52",
  "label": "Recyclage",
  "group": "Saisons & événements",
  "emoji": "♻️"
 },
 {
  "id": "e-commerce-01",
  "label": "Étiquette",
  "group": "Commerce",
  "emoji": "🏷️"
 },
 {
  "id": "e-commerce-02",
  "label": "Prix",
  "group": "Commerce",
  "emoji": "💰"
 },
 {
  "id": "e-commerce-03",
  "label": "Économie",
  "group": "Commerce",
  "emoji": "💸"
 },
 {
  "id": "e-commerce-04",
  "label": "Billet",
  "group": "Commerce",
  "emoji": "💵"
 },
 {
  "id": "e-commerce-05",
  "label": "Euro",
  "group": "Commerce",
  "emoji": "💶"
 },
 {
  "id": "e-commerce-06",
  "label": "Pièce",
  "group": "Commerce",
  "emoji": "🪙"
 },
 {
  "id": "e-commerce-07",
  "label": "Carte bancaire",
  "group": "Commerce",
  "emoji": "💳"
 },
 {
  "id": "e-commerce-08",
  "label": "Panier",
  "group": "Commerce",
  "emoji": "🛒"
 },
 {
  "id": "e-commerce-09",
  "label": "Shopping",
  "group": "Commerce",
  "emoji": "🛍️"
 },
 {
  "id": "e-commerce-10",
  "label": "Colis",
  "group": "Commerce",
  "emoji": "📦"
 },
 {
  "id": "e-commerce-11",
  "label": "Courrier",
  "group": "Commerce",
  "emoji": "📮"
 },
 {
  "id": "e-commerce-12",
  "label": "Réception",
  "group": "Commerce",
  "emoji": "📬"
 },
 {
  "id": "e-commerce-13",
  "label": "Croissance",
  "group": "Commerce",
  "emoji": "📈"
 },
 {
  "id": "e-commerce-14",
  "label": "Baisse",
  "group": "Commerce",
  "emoji": "📉"
 },
 {
  "id": "e-commerce-15",
  "label": "Statistiques",
  "group": "Commerce",
  "emoji": "📊"
 },
 {
  "id": "e-commerce-16",
  "label": "Calendrier",
  "group": "Commerce",
  "emoji": "📅"
 },
 {
  "id": "e-commerce-17",
  "label": "Planning",
  "group": "Commerce",
  "emoji": "🗓️"
 },
 {
  "id": "e-commerce-18",
  "label": "Alarme",
  "group": "Commerce",
  "emoji": "⏰"
 },
 {
  "id": "e-commerce-19",
  "label": "Montre",
  "group": "Commerce",
  "emoji": "⌚"
 },
 {
  "id": "e-commerce-20",
  "label": "Sablier",
  "group": "Commerce",
  "emoji": "⏳"
 },
 {
  "id": "e-commerce-21",
  "label": "Trophée",
  "group": "Commerce",
  "emoji": "🏆"
 },
 {
  "id": "e-commerce-22",
  "label": "Or",
  "group": "Commerce",
  "emoji": "🥇"
 },
 {
  "id": "e-commerce-23",
  "label": "Argent",
  "group": "Commerce",
  "emoji": "🥈"
 },
 {
  "id": "e-commerce-24",
  "label": "Bronze",
  "group": "Commerce",
  "emoji": "🥉"
 },
 {
  "id": "e-commerce-25",
  "label": "Médaille",
  "group": "Commerce",
  "emoji": "🏅"
 },
 {
  "id": "e-commerce-26",
  "label": "Distinction",
  "group": "Commerce",
  "emoji": "🎖️"
 },
 {
  "id": "e-commerce-27",
  "label": "Couronne",
  "group": "Commerce",
  "emoji": "👑"
 },
 {
  "id": "e-commerce-28",
  "label": "Diamant",
  "group": "Commerce",
  "emoji": "💎"
 },
 {
  "id": "e-commerce-29",
  "label": "Accord",
  "group": "Commerce",
  "emoji": "🤝"
 },
 {
  "id": "e-commerce-30",
  "label": "Approuvé",
  "group": "Commerce",
  "emoji": "👍"
 },
 {
  "id": "e-commerce-31",
  "label": "Validé",
  "group": "Commerce",
  "emoji": "✅"
 },
 {
  "id": "e-commerce-32",
  "label": "Contrôle",
  "group": "Commerce",
  "emoji": "✔️"
 },
 {
  "id": "e-commerce-33",
  "label": "Coché",
  "group": "Commerce",
  "emoji": "☑️"
 },
 {
  "id": "e-commerce-34",
  "label": "Objectif",
  "group": "Commerce",
  "emoji": "🎯"
 },
 {
  "id": "e-commerce-35",
  "label": "Clé",
  "group": "Commerce",
  "emoji": "🔑"
 },
 {
  "id": "e-commerce-36",
  "label": "Sécurité",
  "group": "Commerce",
  "emoji": "🔐"
 },
 {
  "id": "e-commerce-37",
  "label": "Protection",
  "group": "Commerce",
  "emoji": "🛡️"
 },
 {
  "id": "e-commerce-38",
  "label": "Notification",
  "group": "Commerce",
  "emoji": "🔔"
 },
 {
  "id": "e-commerce-39",
  "label": "Annonce",
  "group": "Commerce",
  "emoji": "📣"
 },
 {
  "id": "e-commerce-40",
  "label": "Promotion",
  "group": "Commerce",
  "emoji": "📢"
 },
 {
  "id": "e-commerce-41",
  "label": "Idée",
  "group": "Commerce",
  "emoji": "💡"
 },
 {
  "id": "e-commerce-42",
  "label": "Boîte à outils",
  "group": "Commerce",
  "emoji": "🧰"
 },
 {
  "id": "e-commerce-43",
  "label": "Clé outil",
  "group": "Commerce",
  "emoji": "🔧"
 },
 {
  "id": "e-commerce-44",
  "label": "Réglages",
  "group": "Commerce",
  "emoji": "⚙️"
 },
 {
  "id": "e-commerce-45",
  "label": "Aimant",
  "group": "Commerce",
  "emoji": "🧲"
 },
 {
  "id": "e-commerce-46",
  "label": "Commerce",
  "group": "Commerce",
  "emoji": "🏪"
 },
 {
  "id": "e-commerce-47",
  "label": "Magasin",
  "group": "Commerce",
  "emoji": "🏬"
 },
 {
  "id": "e-commerce-48",
  "label": "Entreprise",
  "group": "Commerce",
  "emoji": "🏢"
 },
 {
  "id": "e-commerce-49",
  "label": "Industrie",
  "group": "Commerce",
  "emoji": "🏭"
 },
 {
  "id": "e-commerce-50",
  "label": "Hôtel",
  "group": "Commerce",
  "emoji": "🏨"
 },
 {
  "id": "e-commerce-51",
  "label": "Maison",
  "group": "Commerce",
  "emoji": "🏠"
 },
 {
  "id": "e-commerce-52",
  "label": "Maintenance",
  "group": "Commerce",
  "emoji": "🛠️"
 },
 {
  "id": "e-symbols-01",
  "label": "Cœur rouge",
  "group": "Symboles",
  "emoji": "❤️"
 },
 {
  "id": "e-symbols-02",
  "label": "Cœur orange",
  "group": "Symboles",
  "emoji": "🧡"
 },
 {
  "id": "e-symbols-03",
  "label": "Cœur jaune",
  "group": "Symboles",
  "emoji": "💛"
 },
 {
  "id": "e-symbols-04",
  "label": "Cœur vert",
  "group": "Symboles",
  "emoji": "💚"
 },
 {
  "id": "e-symbols-05",
  "label": "Cœur bleu",
  "group": "Symboles",
  "emoji": "💙"
 },
 {
  "id": "e-symbols-06",
  "label": "Cœur violet",
  "group": "Symboles",
  "emoji": "💜"
 },
 {
  "id": "e-symbols-07",
  "label": "Cœur blanc",
  "group": "Symboles",
  "emoji": "🤍"
 },
 {
  "id": "e-symbols-08",
  "label": "Cœur noir",
  "group": "Symboles",
  "emoji": "🖤"
 },
 {
  "id": "e-symbols-09",
  "label": "Cœur brun",
  "group": "Symboles",
  "emoji": "🤎"
 },
 {
  "id": "e-symbols-10",
  "label": "Cœur brillant",
  "group": "Symboles",
  "emoji": "💖"
 },
 {
  "id": "e-symbols-11",
  "label": "Étoile filante",
  "group": "Symboles",
  "emoji": "💫"
 },
 {
  "id": "e-symbols-12",
  "label": "Impact",
  "group": "Symboles",
  "emoji": "💥"
 },
 {
  "id": "e-symbols-13",
  "label": "Spirale",
  "group": "Symboles",
  "emoji": "🌀"
 },
 {
  "id": "e-symbols-14",
  "label": "Cercle bleu",
  "group": "Symboles",
  "emoji": "🔵"
 },
 {
  "id": "e-symbols-15",
  "label": "Cercle rouge",
  "group": "Symboles",
  "emoji": "🔴"
 },
 {
  "id": "e-symbols-16",
  "label": "Cercle vert",
  "group": "Symboles",
  "emoji": "🟢"
 },
 {
  "id": "e-symbols-17",
  "label": "Cercle jaune",
  "group": "Symboles",
  "emoji": "🟡"
 },
 {
  "id": "e-symbols-18",
  "label": "Cercle orange",
  "group": "Symboles",
  "emoji": "🟠"
 },
 {
  "id": "e-symbols-19",
  "label": "Cercle violet",
  "group": "Symboles",
  "emoji": "🟣"
 },
 {
  "id": "e-symbols-20",
  "label": "Cercle blanc",
  "group": "Symboles",
  "emoji": "⚪"
 },
 {
  "id": "e-symbols-21",
  "label": "Cercle noir",
  "group": "Symboles",
  "emoji": "⚫"
 },
 {
  "id": "e-symbols-22",
  "label": "Carré rouge",
  "group": "Symboles",
  "emoji": "🟥"
 },
 {
  "id": "e-symbols-23",
  "label": "Carré bleu",
  "group": "Symboles",
  "emoji": "🟦"
 },
 {
  "id": "e-symbols-24",
  "label": "Carré vert",
  "group": "Symboles",
  "emoji": "🟩"
 },
 {
  "id": "e-symbols-25",
  "label": "Carré jaune",
  "group": "Symboles",
  "emoji": "🟨"
 },
 {
  "id": "e-symbols-26",
  "label": "Carré orange",
  "group": "Symboles",
  "emoji": "🟧"
 },
 {
  "id": "e-symbols-27",
  "label": "Carré violet",
  "group": "Symboles",
  "emoji": "🟪"
 },
 {
  "id": "e-symbols-28",
  "label": "Carré noir",
  "group": "Symboles",
  "emoji": "⬛"
 },
 {
  "id": "e-symbols-29",
  "label": "Carré blanc",
  "group": "Symboles",
  "emoji": "⬜"
 },
 {
  "id": "e-symbols-30",
  "label": "Losange orange",
  "group": "Symboles",
  "emoji": "🔶"
 },
 {
  "id": "e-symbols-31",
  "label": "Losange bleu",
  "group": "Symboles",
  "emoji": "🔷"
 },
 {
  "id": "e-symbols-32",
  "label": "Petit losange orange",
  "group": "Symboles",
  "emoji": "🔸"
 },
 {
  "id": "e-symbols-33",
  "label": "Petit losange bleu",
  "group": "Symboles",
  "emoji": "🔹"
 },
 {
  "id": "e-symbols-34",
  "label": "Plus",
  "group": "Symboles",
  "emoji": "➕"
 },
 {
  "id": "e-symbols-35",
  "label": "Moins",
  "group": "Symboles",
  "emoji": "➖"
 },
 {
  "id": "e-symbols-36",
  "label": "Multiplication",
  "group": "Symboles",
  "emoji": "✖️"
 },
 {
  "id": "e-symbols-37",
  "label": "Division",
  "group": "Symboles",
  "emoji": "➗"
 },
 {
  "id": "e-symbols-38",
  "label": "Infini",
  "group": "Symboles",
  "emoji": "♾️"
 },
 {
  "id": "e-symbols-39",
  "label": "Attention",
  "group": "Symboles",
  "emoji": "❗"
 },
 {
  "id": "e-symbols-40",
  "label": "Question",
  "group": "Symboles",
  "emoji": "❓"
 },
 {
  "id": "e-symbols-41",
  "label": "Important",
  "group": "Symboles",
  "emoji": "‼️"
 },
 {
  "id": "e-symbols-42",
  "label": "Nouveau",
  "group": "Symboles",
  "emoji": "🆕"
 },
 {
  "id": "e-symbols-43",
  "label": "Gratuit",
  "group": "Symboles",
  "emoji": "🆓"
 },
 {
  "id": "e-symbols-44",
  "label": "Cool",
  "group": "Symboles",
  "emoji": "🆒"
 },
 {
  "id": "e-symbols-45",
  "label": "Niveau supérieur",
  "group": "Symboles",
  "emoji": "🆙"
 },
 {
  "id": "e-symbols-46",
  "label": "OK",
  "group": "Symboles",
  "emoji": "🆗"
 },
 {
  "id": "e-symbols-47",
  "label": "Top",
  "group": "Symboles",
  "emoji": "🔝"
 },
 {
  "id": "e-symbols-48",
  "label": "Bientôt",
  "group": "Symboles",
  "emoji": "🔜"
 },
 {
  "id": "e-symbols-49",
  "label": "Actif",
  "group": "Symboles",
  "emoji": "🔛"
 },
 {
  "id": "e-symbols-50",
  "label": "Fin",
  "group": "Symboles",
  "emoji": "🔚"
 },
 {
  "id": "e-symbols-51",
  "label": "Note",
  "group": "Symboles",
  "emoji": "🎵"
 },
 {
  "id": "e-symbols-52",
  "label": "Musique",
  "group": "Symboles",
  "emoji": "🎶"
 },
 {
  "id": "e-lifestyle-01",
  "label": "Sourire",
  "group": "Lifestyle",
  "emoji": "😀"
 },
 {
  "id": "e-lifestyle-02",
  "label": "Joie",
  "group": "Lifestyle",
  "emoji": "😃"
 },
 {
  "id": "e-lifestyle-03",
  "label": "Enthousiasme",
  "group": "Lifestyle",
  "emoji": "😄"
 },
 {
  "id": "e-lifestyle-04",
  "label": "Grand sourire",
  "group": "Lifestyle",
  "emoji": "😁"
 },
 {
  "id": "e-lifestyle-05",
  "label": "Bienveillance",
  "group": "Lifestyle",
  "emoji": "😊"
 },
 {
  "id": "e-lifestyle-06",
  "label": "Clin d’œil",
  "group": "Lifestyle",
  "emoji": "😉"
 },
 {
  "id": "e-lifestyle-07",
  "label": "Lunettes",
  "group": "Lifestyle",
  "emoji": "😎"
 },
 {
  "id": "e-lifestyle-08",
  "label": "Admiration",
  "group": "Lifestyle",
  "emoji": "🤩"
 },
 {
  "id": "e-lifestyle-09",
  "label": "Célébration",
  "group": "Lifestyle",
  "emoji": "🥳"
 },
 {
  "id": "e-lifestyle-10",
  "label": "Accueil",
  "group": "Lifestyle",
  "emoji": "🤗"
 },
 {
  "id": "e-lifestyle-11",
  "label": "Succès",
  "group": "Lifestyle",
  "emoji": "🙌"
 },
 {
  "id": "e-lifestyle-12",
  "label": "Applaudissement",
  "group": "Lifestyle",
  "emoji": "👏"
 },
 {
  "id": "e-lifestyle-13",
  "label": "Bonjour",
  "group": "Lifestyle",
  "emoji": "👋"
 },
 {
  "id": "e-lifestyle-14",
  "label": "Victoire",
  "group": "Lifestyle",
  "emoji": "✌️"
 },
 {
  "id": "e-lifestyle-15",
  "label": "Parfait",
  "group": "Lifestyle",
  "emoji": "👌"
 },
 {
  "id": "e-lifestyle-16",
  "label": "Chance",
  "group": "Lifestyle",
  "emoji": "🤞"
 },
 {
  "id": "e-lifestyle-17",
  "label": "Force",
  "group": "Lifestyle",
  "emoji": "💪"
 },
 {
  "id": "e-lifestyle-18",
  "label": "Merci",
  "group": "Lifestyle",
  "emoji": "🙏"
 },
 {
  "id": "e-lifestyle-19",
  "label": "Regard",
  "group": "Lifestyle",
  "emoji": "👀"
 },
 {
  "id": "e-lifestyle-20",
  "label": "Papillon",
  "group": "Lifestyle",
  "emoji": "🦋"
 },
 {
  "id": "e-lifestyle-21",
  "label": "Abeille",
  "group": "Lifestyle",
  "emoji": "🐝"
 },
 {
  "id": "e-lifestyle-22",
  "label": "Aigle",
  "group": "Lifestyle",
  "emoji": "🦅"
 },
 {
  "id": "e-lifestyle-23",
  "label": "Lion",
  "group": "Lifestyle",
  "emoji": "🦁"
 },
 {
  "id": "e-lifestyle-24",
  "label": "Léopard",
  "group": "Lifestyle",
  "emoji": "🐆"
 },
 {
  "id": "e-lifestyle-25",
  "label": "Dauphin",
  "group": "Lifestyle",
  "emoji": "🐬"
 },
 {
  "id": "e-lifestyle-26",
  "label": "Tortue",
  "group": "Lifestyle",
  "emoji": "🐢"
 },
 {
  "id": "e-lifestyle-27",
  "label": "Pingouin",
  "group": "Lifestyle",
  "emoji": "🐧"
 },
 {
  "id": "e-lifestyle-28",
  "label": "Renard",
  "group": "Lifestyle",
  "emoji": "🦊"
 },
 {
  "id": "e-lifestyle-29",
  "label": "Cheval",
  "group": "Lifestyle",
  "emoji": "🐎"
 },
 {
  "id": "e-lifestyle-30",
  "label": "Football",
  "group": "Lifestyle",
  "emoji": "⚽"
 },
 {
  "id": "e-lifestyle-31",
  "label": "Basket",
  "group": "Lifestyle",
  "emoji": "🏀"
 },
 {
  "id": "e-lifestyle-32",
  "label": "Tennis",
  "group": "Lifestyle",
  "emoji": "🎾"
 },
 {
  "id": "e-lifestyle-33",
  "label": "Arrivée",
  "group": "Lifestyle",
  "emoji": "🏁"
 },
 {
  "id": "e-lifestyle-34",
  "label": "Course à pied",
  "group": "Lifestyle",
  "emoji": "🏃"
 },
 {
  "id": "e-lifestyle-35",
  "label": "Ski",
  "group": "Lifestyle",
  "emoji": "⛷️"
 },
 {
  "id": "e-lifestyle-36",
  "label": "Surf",
  "group": "Lifestyle",
  "emoji": "🏄"
 },
 {
  "id": "e-lifestyle-37",
  "label": "Montagne",
  "group": "Lifestyle",
  "emoji": "⛰️"
 },
 {
  "id": "e-lifestyle-38",
  "label": "Plage",
  "group": "Lifestyle",
  "emoji": "🏖️"
 },
 {
  "id": "e-lifestyle-39",
  "label": "Camping",
  "group": "Lifestyle",
  "emoji": "🏕️"
 },
 {
  "id": "e-lifestyle-40",
  "label": "Café",
  "group": "Lifestyle",
  "emoji": "☕"
 },
 {
  "id": "e-lifestyle-41",
  "label": "Thé",
  "group": "Lifestyle",
  "emoji": "🍵"
 },
 {
  "id": "e-lifestyle-42",
  "label": "Boisson",
  "group": "Lifestyle",
  "emoji": "🥤"
 },
 {
  "id": "e-lifestyle-43",
  "label": "Burger",
  "group": "Lifestyle",
  "emoji": "🍔"
 },
 {
  "id": "e-lifestyle-44",
  "label": "Croissant",
  "group": "Lifestyle",
  "emoji": "🥐"
 },
 {
  "id": "e-lifestyle-45",
  "label": "Pomme",
  "group": "Lifestyle",
  "emoji": "🍎"
 },
 {
  "id": "e-lifestyle-46",
  "label": "Citron",
  "group": "Lifestyle",
  "emoji": "🍋"
 },
 {
  "id": "e-lifestyle-47",
  "label": "Pastèque",
  "group": "Lifestyle",
  "emoji": "🍉"
 },
 {
  "id": "e-lifestyle-48",
  "label": "Raisin",
  "group": "Lifestyle",
  "emoji": "🍇"
 }
];
export const BD_MOTIONS=[
 {
  "id": "none",
  "label": "Fixe"
 },
 {
  "id": "drift-left",
  "label": "Défilement gauche"
 },
 {
  "id": "drift-right",
  "label": "Défilement droite"
 },
 {
  "id": "drift-up",
  "label": "Montée douce"
 },
 {
  "id": "drift-down",
  "label": "Descente douce"
 },
 {
  "id": "pulse",
  "label": "Pulsation"
 },
 {
  "id": "breath",
  "label": "Respiration"
 },
 {
  "id": "sway",
  "label": "Balancement"
 },
 {
  "id": "tilt-left",
  "label": "Inclinaison gauche"
 },
 {
  "id": "tilt-right",
  "label": "Inclinaison droite"
 },
 {
  "id": "spin",
  "label": "Rotation horaire"
 },
 {
  "id": "reverse-spin",
  "label": "Rotation antihoraire"
 },
 {
  "id": "orbit",
  "label": "Orbite"
 },
 {
  "id": "bounce",
  "label": "Rebond"
 },
 {
  "id": "slide-pop",
  "label": "Glissement accentué"
 },
 {
  "id": "float",
  "label": "Flottement"
 },
 {
  "id": "soft-fade",
  "label": "Fondu doux"
 },
 {
  "id": "wave",
  "label": "Vague"
 },
 {
  "id": "flip-x",
  "label": "Pivot horizontal"
 },
 {
  "id": "flip-y",
  "label": "Pivot vertical"
 },
 {
  "id": "stretch",
  "label": "Élasticité"
 },
 {
  "id": "glide-diagonal",
  "label": "Diagonale"
 },
 {
  "id": "soft-glow",
  "label": "Halo doux"
 }
] as const;
export type BDMotion=typeof BD_MOTIONS[number]["id"];
export type BDVisual={enabled:boolean;source:"preset"|"upload";preset_id:string|null;image_png:string|null;motion:BDMotion;schedule:"always"|"range"|"months";start_date:string|null;end_date:string|null;months:number[]};
export const BD_VISUAL_FIELDS="enabled,source,preset_id,image_png,motion,schedule,start_date,end_date,months";
export const BD_VISUAL_PUBLIC_FIELDS="enabled,source,preset_id,motion,schedule,start_date,end_date,months,image_token";
export const BD_PRESET_MAP=new Map(BD_PRESETS.map(p=>[p.id,p]));
export const defaultBDVisual=():BDVisual=>({enabled:false,source:"preset",preset_id:"v-arrow-left",image_png:null,motion:"none",schedule:"always",start_date:null,end_date:null,months:[]});
function validDate(s:unknown):s is string{
 if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s.slice(0,4)==="0000")return false;
 const t=Date.parse(s+"T00:00:00Z");return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s;
}
export function normalizeBDVisual(value:unknown):BDVisual{
 if(!value||typeof value!=="object")throw Error("Configuration visuelle invalide.");
 const v=value as Partial<BDVisual>;
 if(typeof v.enabled!=="boolean"||!(v.source==="preset"||v.source==="upload")||!BD_MOTIONS.some(m=>m.id===v.motion)||!(v.schedule==="always"||v.schedule==="range"||v.schedule==="months"))throw Error("Configuration visuelle invalide.");
 const out:BDVisual={enabled:v.enabled,source:v.source,preset_id:null,image_png:null,motion:v.motion as BDMotion,schedule:v.schedule,start_date:null,end_date:null,months:[]};
 if(v.source==="preset"){if(typeof v.preset_id!=="string"||!BD_PRESET_MAP.has(v.preset_id))throw Error("Sélectionnez un pictogramme.");out.preset_id=v.preset_id;}
 else{if(typeof v.image_png!=="string"||v.image_png.length>100000||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(v.image_png)||!v.image_png)throw Error("Sélectionnez une image.");out.image_png=v.image_png;}
 if(v.schedule==="range"){if(!validDate(v.start_date)||!validDate(v.end_date)||v.start_date>v.end_date)throw Error("Dates de début et de fin invalides.");out.start_date=v.start_date;out.end_date=v.end_date;}
 if(v.schedule==="months"){if(!Array.isArray(v.months)||!v.months.length||v.months.some(m=>!Number.isInteger(m)||m<1||m>12))throw Error("Sélectionnez au moins un mois.");out.months=[...new Set(v.months)].sort((a,b)=>a-b);}
 return out;
}
export function bdVisualActive(v:BDVisual|null,now=new Date()):boolean{
 if(!v?.enabled)return false;
 const day=now.toISOString().slice(0,10);
 return v.schedule==="always"||(v.schedule==="range"&&!!v.start_date&&!!v.end_date&&v.start_date<=day&&day<=v.end_date)||(v.schedule==="months"&&v.months.includes(now.getUTCMonth()+1));
}
