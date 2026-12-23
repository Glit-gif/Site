# Ombrine

Site de démonstration d'un restaurant gastronomique fictif : six plats en 3D à faire tourner à 360°, carte filtrable, réservation par créneaux et avis.

![Aperçu du site](apercu.jpg)

## Voir le site sur son ordinateur

Double-cliquer sur `index.html`. Il n'y a rien à installer ni à compiler.

## Le mettre en ligne avec GitHub Pages

1. Sur GitHub, créer un dépôt public, par exemple `ombrine`.
2. Cliquer sur **Add file > Upload files**, puis y glisser **tout le contenu** de ce dossier (`index.html` doit être à la racine du dépôt). Valider avec **Commit changes**.
3. Ouvrir **Settings > Pages**, choisir **Deploy from a branch**, puis la branche `main` et le dossier `/ (root)`. Enregistrer.
4. Après quelques minutes, le site est en ligne à l'adresse `https://VOTRE-PSEUDO.github.io/ombrine/`.

## Personnaliser

| Pour changer | Fichier |
|---|---|
| Adresse e-mail du bouton de contact, plats, prix, couleurs, horaires, avis | `js/config.js` |
| Textes des sections | `index.html` |
| Mise en page et styles | `css/style.css` |
| Modèles 3D des plats | `js/plats3d.js` |
| Animation au scroll et rotation | `js/scene.js` |

## Limites de la démonstration

- Les réservations et les avis sont enregistrés dans le navigateur du visiteur (`localStorage`). Rien n'est envoyé, et les autres visiteurs ne les voient pas.
- Les disponibilités sont simulées. Un vrai restaurant aurait besoin d'un service de réservation ou d'une base de données.
- Le restaurant, les prix et les avis sont inventés.

## Licences des éléments inclus

Three.js (MIT), polices Anybody et Instrument Sans (SIL Open Font License). Les textes de licence sont dans `vendor/` et `fonts/`.
