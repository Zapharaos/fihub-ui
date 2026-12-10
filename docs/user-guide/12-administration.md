# 12. Administration (`/dashboard/admin`)

Visible uniquement pour les comptes disposant des permissions correspondantes ; chaque section n'apparaît que si vous avez la permission associée.

- **Vue d'ensemble** : tuiles d'accès aux sections disponibles.
- **Courtiers** (`admin.brokers.list`) : créer, modifier (nom, image, statut **Désactivé** pour empêcher les utilisateurs d'interagir avec lui) ou supprimer un courtier. La suppression efface toutes les transactions associées.
- **Rôles** (`admin.roles.*`) : créer et modifier des rôles en sélectionnant leurs permissions (valeur, portée, description), dans la limite d'un nombre maximum de permissions par rôle.
- **Utilisateurs** (`admin.users.*`) : consulter les utilisateurs et modifier leurs rôles.
- **Audit** (`admin.audit.list`) : vues **Historique** (toutes les actions, filtrables par recherche, type d'événement, statut et période), **Connexions suspectes** (pays différent de la session précédente) et **Pays** (connexions par pays).
- **Supervision des synchros** (`front.admin.sync`) : santé des synchronisations de tous les utilisateurs sur une fenêtre de jours (exécutions, taux de succès, échecs, en cours, durée moyenne, transactions importées, répartition par jour, par fournisseur et par erreur).

Une page sans permission affiche « Vous n'avez pas la permission d'accéder à cette page. »
