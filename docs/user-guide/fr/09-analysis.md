# 9. Analyse du portefeuille (`/dashboard/analysis`)

Indicateurs de performance, de risque et d'allocation, avec les chiffres qui les expliquent. En haut : **Comptes analysés** (tous ou une sélection) et la période (1M, 3M, 6M, YTD, 1A, Tout).

> Ce sont des indicateurs calculés à partir de vos données, pas des conseils en investissement.

## Vue d'ensemble
- KPI : valeur de marché, TWR, XIRR, volatilité, perte maximale, ratio de Sharpe, liquidités, liquidités dormantes.
- **Concentration** : poids de la 1re ligne, des 5 premières, indice HHI, nombre de positions effectives.
- **Allocation réelle vs cible** (barre = poids réel, trait = cible), avec **Modifier les cibles**.
- **Doublons potentiels** : paires de lignes très corrélées, qui apportent peu de diversification.

## Positions
Tableau par actif : **score** (0 à 100), indicateur (**Renforcer ?**, **Conserver**, **Surveiller**, **À revoir**), poids, valeur, TWR, écart vs indice, volatilité, perte max., Sharpe, bêta, tendance. Cliquez sur un score pour son détail.

Le score additionne 5 critères : performance vs indice (35 pts), rendement ajusté du risque (20), concentration (15), tendance (15), baisse depuis le plus haut (15). Un critère non calculable reçoit des points neutres.

## Risque / rendement
Nuage de bulles : volatilité en abscisse, performance (TWR) en ordonnée, taille = poids dans le portefeuille.

## Signaux
Alertes classées par sévérité (Critique, Attention, Positif, Info) : sous/surperformance vs indice, ligne surpondérée, forte baisse, doublon, prise de bénéfices envisageable, liquidités dormantes, écart à l'allocation cible, cours non mis à jour. Le bouton **Simuler la vente** ouvre le simulateur.

**Simulateur de vente** : choisissez le compte et la quantité (ou toute la position) puis **Simuler**. Résultat : produit de cession, frais estimés, prix de revient, plus/moins-value, fiscalité estimée selon l'enveloppe (flat tax, PEA moins/plus de 5 ans, assurance vie moins/plus de 8 ans, PER…), net après impôts et nouveau poids. Estimation indicative, hors situation fiscale personnelle.

## Rééquilibrage
Indiquez un **apport supplémentaire** éventuel, cochez ou non **Autoriser les ventes**, puis **Calculer**. Fihub propose des mouvements (achat/vente, quantité, montant, impôt estimé, motif) et montre l'écart à la cible avant/après. Les liquidités et l'apport sont utilisés en priorité ; les ventes privilégient l'enveloppe la moins taxée. Des cibles doivent être définies (onglet Réglages).

## Réglages
- **Seuils des signaux** : sous-performance, poids maximal d'une ligne, baisse depuis le plus haut, surperformance, liquidités dormantes, corrélation des doublons ; option **Me notifier des signaux critiques**.
- **Allocation cible** : ajoutez des cibles par dimension (classe d'actifs, pays, devise, actif). La somme par dimension ne peut pas dépasser 100 %.
- **Indice de référence par actif** : remplacez l'indice par défaut d'un actif.
