# 6. Imports de fichiers

## Assistant d'import (`/dashboard/imports/new`)

Accessible via **Importer un fichier** (page Imports, liste des transactions ou menu d'un compte). Quatre étapes :

### 1. Fichier
- **Compte de destination** (créez-en un d'abord si nécessaire).
- **Format** : **Détection automatique** reconnaît les exports connus ; **Générique** permet d'indiquer vous-même les colonnes. Les formats marqués « non validé » sont proposés mais encore peu éprouvés. Un lien **Télécharger le modèle** fournit un fichier exemple.
- **Fichier** : CSV ou XLSX, 10 Mio maximum, 50 000 lignes maximum. Glissez-déposez ou cliquez pour choisir.

### 2. Colonnes (format générique ou non reconnu)
Associez chaque information à une colonne du fichier. Obligatoires : **date**, **symbole**, **quantité**. Également : type d'opération, ISIN, montant total, prix unitaire, devise, frais, devise des frais, identifiant unique, notes.
- **Format de date** : « auto » ou un format Go (ex. `02/01/2006` pour JJ/MM/AAAA).
- **Séparateur décimal**, **type par défaut**, **devise par défaut**.
- **Correspondance des types** : associez les valeurs de votre colonne « type » (ex. « Achat », « BUY ») aux types Fihub.

### 3. Aperçu
Chaque ligne a un statut **Nouvelle**, **Doublon** ou **Erreur** (avec le motif : date invalide, quantité manquante, ISIN invalide, doublon dans le fichier…). La synthèse indique aussi les **actifs à créer**. Filtrez par statut, cochez/décochez des lignes ou utilisez **Tout inclure / Tout exclure**, puis **Importer n transaction(s)**.

> L'aperçu expire après **30 minutes** : au-delà, renvoyez le fichier.

### 4. Résultat
Nombre de transactions importées, exclues, doublons, erreurs et actifs créés, avec **Voir les transactions**.

## Historique des imports (`/dashboard/imports`)

Cette page n'est plus dans le menu : on y arrive depuis l'assistant d'import (bouton retour / fin d'import).

Liste de vos imports (date, compte, fichier, format). **Annuler l'import** supprime définitivement toutes les transactions créées par ce fichier : pratique pour corriger un mauvais import puis recommencer.

## Conseils
- Les doublons sont détectés : réimporter le même fichier n'ajoute pas de transactions en double. Mappez la colonne **identifiant unique** si votre export en fournit une.
- Importez un fichier par compte.
