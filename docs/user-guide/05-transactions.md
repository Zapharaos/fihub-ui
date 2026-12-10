# 5. Transactions (`/dashboard/transactions`)

## Types de transaction

Achat, Vente, Dépôt, Retrait, Dividende, Intérêts, Frais, Transfert entrant, Transfert sortant, Récompense de staking, Division (split), Saveback, Arrondi (round-up), Plan d'investissement.

Source d'une transaction : **Manuelle**, **Import CSV** ou **Synchronisation**.

## La liste

- Cartes de synthèse : nombre de transactions, investi (achats), produits de cession (ventes), revenus (dividendes, intérêts, récompenses), frais, calculés selon les filtres.
- Colonnes : date, compte/courtier, type, actif, quantité, prix unitaire, total, frais.
- Menu de ligne : ouvrir, modifier, supprimer, **Seulement cet actif** (filtre rapide).

### Filtres

Ouvrez le panneau **Filtres** :
- recherche (actif, notes) ;
- période : du / au, ou raccourcis (7 jours, 30 jours, ce mois-ci, mois dernier, depuis janvier, année dernière, 12 mois) ;
- comptes, courtiers, actifs, types, sources, devises ;
- montant min/max et quantité min/max.

Cliquez sur **Voir les résultats**. Les filtres actifs apparaissent sous forme de puces que l'on peut **Retirer** individuellement ou **Tout effacer**. Les filtres « Synchronisation » et « Import de fichier » s'appliquent quand vous arrivez depuis une synchronisation ou un import.

### Exporter

Bouton **Exporter** :
1. **Format**.
2. **Colonnes** : préréglage **Complet**, **Compact** ou **Fiscal** (pour la déclaration), ou **Choisir les colonnes** (y compris colonnes techniques : identifiants, fichier d'import, ID de synchronisation).
3. **Périmètre** : appliquer les filtres actifs de la liste, ou tout exporter.
4. **Options CSV** : séparateur (`,` `;` Tab `|`), séparateur décimal (1.5 / 1,5), ligne d'en-tête. Le préréglage **Excel FR** règle tout pour Excel en français.
5. **Télécharger**. L'export est limité aux 50 000 premières transactions.

## Ajouter une transaction (`/dashboard/transactions/add`)

1. **Compte** (obligatoire ; si vous n'en avez pas, créez-en un dans Comptes).
2. **Type de transaction**.
3. **Date** et **Heure (facultative)** : enregistrées telles quelles, quel que soit votre fuseau horaire.
4. **Actif** : recherchez par symbole, nom ou ISIN. Les résultats sont groupés en **Mes actifs** et **Données de marché**. Si l'actif est introuvable, **Créer un actif** (symbole, nom, type, ISIN facultatif de 12 caractères).
5. **Quantité**, **Montant total**, **Devise**.
6. **Prix unitaire** : facultatif, calculé à partir du total et de la quantité s'il est vide.
7. **Frais**, **Devise des frais** (identique à la devise par défaut), **Notes**.

Validez avec **Ajouter la transaction**, ou **Ajouter et continuer** pour enchaîner plusieurs saisies.

Les nombres acceptent « . » ou « , » comme séparateur décimal (jusqu'à 18 décimales).

## Détail d'une transaction (`/dashboard/transactions/:id`)

- Vue d'ensemble (date, compte, type, actif, quantité, montants, frais, devise, source, notes, ID externe).
- **Effet sur la position** : quantité, PRU, prix de revient et plus/moins-value réalisée après l'opération.
- **Origine** : saisie manuelle, fichier importé (avec lien vers les transactions du même import) ou synchronisation.
- **Transactions sur cet actif** et métadonnées (créée le / modifiée le).

**Modifier** ouvre le même formulaire que l'ajout ; **Supprimer** est irréversible.
