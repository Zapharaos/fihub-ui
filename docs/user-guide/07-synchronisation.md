# 7. Synchronisation automatique

La synchronisation récupère automatiquement les transactions d'un compte.

## Sources

| Source | Ce qu'il faut fournir |
|---|---|
| Binance | Clés API **en lecture seule** du compte (section « Clés API ») |
| Bitcoin | Adresses publiques (`bc1…`, `1…` ou `3…`) |
| Ethereum | Adresses publiques (`0x…`) |
| Banque | Proposée selon la configuration du serveur |

Une source peut être marquée « Indisponible pour le moment » si le serveur ne la prend pas encore en charge, et seules les sources compatibles avec le type du compte sont proposées.

> Ne saisissez **jamais** de clé privée ni de phrase de récupération : seules les adresses publiques sont nécessaires. Une clé API avec droits de trading ou de retrait est refusée.

## Configurer (menu d'un compte > Synchronisation)

Onglet **Paramètres** :
1. Choisissez la **Source**.
2. Ajoutez les adresses (bouton **Ajouter**) ou vérifiez que les clés API sont configurées (**Gérer les clés API**).
3. Cochez **Synchronisation automatique** (toutes les quelques heures) si souhaité.
4. **Tester la connexion**, puis enregistrez.
5. **Synchroniser** lance une exécution immédiate.

Onglets **Historique** (date, déclenchement manuel/automatique, statut, importées, doublons) et **Soldes** (quantités connues par actif).

**Désactiver la synchronisation** conserve les transactions déjà importées.

## Historique des synchros (`/dashboard/sync`)

Indicateurs (exécutions, taux de succès, échecs, comptes synchronisés), filtres (comptes, statut, déclencheur, fournisseur, erreur, période) et liste des exécutions. Le détail d'une exécution (`/dashboard/sync/:id`) montre la chronologie (en file, démarrée, terminée), les durées, les transactions créées et les doublons ignorés.

Statuts : En attente, En cours, Réussie, En erreur. Les erreurs réseau, de limite de requêtes ou de la source sont **réessayées automatiquement**. Après plusieurs échecs consécutifs, une alerte « Synchronisation en échec » peut vous être envoyée (voir Paramètres > Alertes).
