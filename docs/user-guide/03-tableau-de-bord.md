# 3. Tableau de bord (`/dashboard`)

Le tableau de bord présente votre patrimoine en valeur de marché, dans votre devise d'analyse.

## Sans transaction

Tant qu'aucune transaction n'existe, un écran « Aucune transaction pour le moment » propose des raccourcis : ajouter une transaction, voir les transactions, gérer les courtiers, gérer les comptes.

## Statut de calcul

L'historique quotidien du portefeuille est calculé côté serveur. Un indicateur affiche **Calcul en cours…**, **À jour au …** ou **Pas encore calculé**. Le bouton **Recalculer** relance le calcul (utile après un gros import).

## Sections

- **Indicateurs clés** : valeur de marché (avec liquidités), plus-value latente (et prix de revient), revenus et frais, performance (TWR).
- **Valeur dans le temps** : graphique de valeur, avec **Répartir par** (classe d'actifs, compte, courtier, pays, devise, actif).
- **Performance** : TWR, rendement annualisé (XIRR), gain, apports nets. Le champ **Comparer avec…** ajoute un indice ou un actif de comparaison (ex. CW8, BTC).
- **Répartition** : donut en valeur de marché, regroupable par classe d'actifs, compte, courtier, pays, devise ou actif.
- **Top & flop de la période**.
- **Dividendes & intérêts (12 mois)** : dividendes, intérêts, staking.
- **Positions ouvertes** : quantité, coût moyen, cours, valeur, PV latente, poids, frais. Une mention signale les actifs sans cours de marché (le dernier prix de transaction est alors utilisé).
- **Transactions récentes** avec un lien **Tout voir**.
- **Flux bancaires** : section annoncée « Bientôt ».

## Comprendre TWR et XIRR

- **TWR** (rendement pondéré par le temps) : performance de vos placements seuls, sans l'effet de vos dépôts et retraits. Idéal pour comparer à un indice.
- **XIRR** (rendement annualisé) : votre rendement personnel par an, qui tient compte du moment et du montant de chaque versement.
