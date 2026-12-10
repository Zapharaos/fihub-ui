# 4. Comptes et courtiers

## Notions

- Un **courtier** (ou fournisseur) est l'établissement : banque, courtier, plateforme crypto…
- Un **compte** est une enveloppe précise chez ce fournisseur (PEA, CTO, livret, wallet…). **Toute transaction est rattachée à un compte.**

## Page Comptes (`/dashboard/accounts`)

En-tête : valeur totale, nombre de comptes affichés, comptes synchronisés (et ceux en erreur), lien vers l'historique des synchros. Des graphiques montrent la répartition **par compte** et **par type de compte**. Les comptes sont groupés (Enveloppes, Épargne, Crypto, Banque, Autre) et filtrables via « Rechercher un compte ou un courtier ».

Colonnes : nom, type, devise, nombre de transactions, état de synchronisation, valeur, plus/moins-value latente.

### Créer un compte

Cliquez sur **Ajouter un compte** puis renseignez :

| Champ | Conseil |
|---|---|
| Fournisseur | Obligatoire. |
| Nom du compte | 1 à 100 caractères, unique parmi vos comptes. |
| Type de compte | Compte bancaire, Courtier, Plateforme crypto, Portefeuille crypto, PEA, PEA-PME, Compte-titres (CTO), Assurance vie, PER, Livret / épargne, Autre. **Le type détermine le traitement fiscal.** |
| Devise de référence | ex. EUR. |
| Référence (facultatif) | IBAN masqué, n° de compte, adresse publique… (200 caractères max). |
| Date d'ouverture (facultatif) | Utilisée pour les jalons fiscaux (5 ans PEA, 8 ans assurance vie). **Renseignez-la.** |
| Suivre les liquidités | Activé : dépôts et retraits sont les flux d'argent et le solde espèces est suivi. Désactivé : chaque achat/vente est traité comme un apport/retrait. |
| Compte archivé | Masque le compte par défaut. |

### Actions sur un compte (menu de ligne)

- **Modifier**, **Importer un fichier**, **Transactions** (liste filtrée sur ce compte), paramètres de **Synchronisation**.
- **Archiver / Désarchiver** : le compte est masqué sans perte de données. **Afficher les archivés (n)** permet de les revoir.
- **Supprimer** : si le compte contient des transactions, une seconde confirmation (« Tout supprimer ») avertit qu'elles seront **définitivement supprimées**. Préférez l'archivage en cas de doute.

### Clés API

Section **Clés API** d'un compte : clé, secret et passphrase (seulement si la plateforme en demande une). Elles sont chiffrées et ne sont jamais réaffichées ; vous pouvez les **remplacer** ou les **supprimer**. **Utilisez uniquement des clés en lecture seule**, jamais de droits de retrait ou de trading.

### Détail d'un compte (`/dashboard/accounts/:id`)

Indicateurs (net investi, revenus, frais, performance TWR), graphique configurable (mesure Valeur / Performance %, type Ligne / Aire / Empilé, granularité Auto / Jour / Semaine / Mois, période y compris personnalisée) et onglets **Positions**, **Transactions récentes**, **Synchronisation** (fournisseur, mode automatique ou manuel, dernière exécution, dernier succès).

## Page Courtiers (`/dashboard/brokers`)

Liste des courtiers que vous utilisez avec leur nombre de comptes, et des graphiques de **répartition par courtier** et de **plus-values latentes par courtier**.

### Ajouter un courtier (`/dashboard/brokers/add`)

1. **Sélectionnez un courtier** dans la liste gérée par l'administrateur.
2. Choisissez le **type de configuration** : **Manuel** (vous saisissez ou importez vos transactions) ou **Synchronisé** (récupération automatique, avec clé et secret d'API).
3. **Ajouter le courtier**.

Le détail d'un courtier (`/dashboard/brokers/:id`) affiche la même vue consolidée que le détail d'un compte, avec un onglet **Comptes**. Retirer un courtier **supprime toutes les transactions associées** (irréversible).
