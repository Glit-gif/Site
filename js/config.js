/* ============================================================
   TOUT CE QUE TU PEUX PERSONNALISER SANS TOUCHER AU RESTE
   ============================================================ */
window.CONFIG = {
  // Ton adresse, pour le bouton « Demander un site comme celui-ci ».
  // Attention : elle sera visible publiquement sur le site.
  email: "",

  // Réservation
  joursFermes: [0, 1],                 // 0 = dimanche, 1 = lundi…
  datesFermees: ["12-25", "01-01"],    // mois-jour
  joursOuverts: 60,                    // on peut réserver jusqu'à J+60
  services: {
    "Déjeuner": ["12:00", "12:30", "13:00", "13:30"],
    "Dîner": ["19:00", "19:30", "20:00", "20:30", "21:00"]
  },

  // La carte. L'ordre est celui de l'animation au scroll.
  // id : nom du modèle 3D dans js/plats3d.js
  // fond / encre : couleurs de la page pendant ce plat
  plats: [
    { id: "ombrine", mot: "AGRUMES", nom: "Ombrine, sanguine et fenouil", type: "Plat", prix: 38,
      texte: "Filet rôti sur la peau à la braise, beurre blanc à l'orange sanguine, fenouil cru et œufs de truite.",
      allergenes: ["poisson", "lait"], vegetarien: false, fond: "#BFD6E0", encre: "#6B1230" },
    { id: "saintjacques", mot: "MENTHE", nom: "Saint-Jacques, petits pois et menthe", type: "Plat", prix: 42,
      texte: "Noix saisies d'un seul côté, purée de petits pois, menthe du jardin et vrilles croquantes.",
      allergenes: ["mollusques", "lait"], vegetarien: false, fond: "#BFDD8E", encre: "#143F2B" },
    { id: "betterave", mot: "BETTERAVE", nom: "Betteraves, chèvre frais et pistache", type: "Entrée", prix: 19,
      texte: "Trois betteraves cuites en croûte de sel, tranchées fines, chèvre fouetté et pistaches grillées.",
      allergenes: ["lait", "fruits à coque"], vegetarien: true, fond: "#F6B8C6", encre: "#5C0A33" },
    { id: "oeuf", mot: "ŒUF", nom: "Œuf parfait, cèpes et noisette", type: "Entrée", prix: 22,
      texte: "Œuf cuit à 64 degrés, crème de cèpes, champignons poêlés, croûtons au beurre et jus corsé.",
      allergenes: ["œuf", "lait", "gluten", "fruits à coque"], vegetarien: true, fond: "#F9CB45", encre: "#43210C" },
    { id: "poulpe", mot: "POULPE", nom: "Poulpe à la braise, romesco", type: "Plat", prix: 34,
      texte: "Tentacules grillés au feu de bois, sauce romesco aux amandes, grenailles et aïoli au safran.",
      allergenes: ["mollusques", "œuf", "fruits à coque"], vegetarien: false, fond: "#FF8A5C", encre: "#43091F" },
    { id: "citron", mot: "CITRON", nom: "Citron de Menton en trompe-l'œil", type: "Dessert", prix: 17,
      texte: "Coque fine au chocolat blanc, crémeux citron, cœur au basilic, sablé breton et meringue brûlée.",
      allergenes: ["lait", "œuf", "gluten"], vegetarien: true, fond: "#C9C2F2", encre: "#2B1B66" }
  ],

  // Avis d'exemple, affichés avec la mention « Exemple ».
  avis: [
    { nom: "Camille", note: 5, plat: "poulpe", texte: "Le poulpe est fondant, avec un vrai goût de feu de bois. La sauce romesco mérite le voyage à elle seule." },
    { nom: "Nour", note: 5, plat: "citron", texte: "On hésite à casser le citron tellement il est beau. À l'intérieur, c'est frais et peu sucré." },
    { nom: "Dominique", note: 4, plat: "oeuf", texte: "Très bel accord entre l'œuf et les cèpes. J'aurais aimé un peu plus de croûtons." }
  ]
};
