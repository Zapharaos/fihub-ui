# 8. Actifs

## Liste (`/dashboard/assets`)

Tous les actifs que vous détenez, sur l'ensemble de vos comptes : nombre d'actifs détenus, répartition **par actif** et **par classe d'actif**, et **détail par compte**. Recherche par symbole ou nom.

Types d'actifs : Crypto, Action, ETF, Fonds, Obligation, Liquidités, Autre.

## Détail d'un actif (`/dashboard/assets/:id`)

- **Source des cours** : Yahoo Finance, CoinGecko, Manuel ou Aucun cours ; date du dernier cours ; bouton **Actualiser les cours**.
- **Historique des cours** sur la période choisie.
- **Cours manuels** : pour un actif sans données de marché (fonds euros, actif non coté…), saisissez sa valeur à une date (date + cours). Sans cours, Fihub utilise le dernier prix de transaction.
- **Nom personnalisé** : alias lisible (ex. « PEA S&P 500 ») via **Donner un nom / Renommer / Retirer le nom**.
- **Logo** : URL https vers une image carrée (PNG, SVG, WebP).
- **Pays** (code ISO 3166-1, ex. FR) : pays de l'émetteur ou domicile du fonds ; utilisé pour la répartition par pays.
