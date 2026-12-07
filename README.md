# codex-prime3

Projet web initialisé avec une page HTML simple, prêt à évoluer et à être publié avec GitHub Pages.

## Fichiers

- `index.html` : page d'accueil du projet
- `README.md` : présentation du dépôt

## GitHub Pages

Pour publier le site :
1. Ouvrir **Settings** du dépôt.
2. Aller dans **Pages**.
3. Dans **Build and deployment**, choisir **Deploy from a branch**.
4. Sélectionner la branche **main** et le dossier **/ (root)**.
5. Enregistrer.

## Traceurs

Inventaire du code de la branche `main` au 2026-12-07 :

- Stockage local `codex-prime3:consentement` : version, dates et choix, durée maximale de six mois, nécessaire à la mémorisation de la décision.
- Statistiques : aucun outil intégré identifié.
- Vidéos et cartes : aucune intégration identifiée.
- Cloudflare Worker : accès fonctionnel au catalogue en ligne, uniquement sur demande explicite après le choix. L'authentification peut impliquer Cloudflare Access ; ses cookies en session authentifiée n'ont pas été vérifiés. Ce service n'est pas un outil de statistiques.

La page `cookies.html` décrit ces usages. Toute future intégration facultative doit être inventoriée, la version de consentement actualisée et ses ressources placées dans un `<template data-consent-statistiques>` (scripts de statistiques) ou `<template data-consent-media="video">` / `<template data-consent-media="carte">` (iframe avec titre accessible). Ne pas inclure de script, iframe, image distante de prévisualisation ou préconnexion active en dehors de ces templates. Les liens externes ordinaires ne chargent pas ces contenus intégrés.
