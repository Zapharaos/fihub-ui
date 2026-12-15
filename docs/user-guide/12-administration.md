# 12. Administration (`/dashboard/admin`)

Visible uniquement pour les comptes disposant des permissions correspondantes ; chaque section n'apparaît que si vous avez la permission associée.

- **Vue d'ensemble** : tuiles d'accès aux sections disponibles.
- **Courtiers** (`admin.brokers.list`) : créer, modifier (nom, image, statut **Désactivé** pour empêcher les utilisateurs d'interagir avec lui) ou supprimer un courtier. La suppression efface toutes les transactions associées.
- **Rôles** (`admin.roles.*`) : créer et modifier des rôles en sélectionnant leurs permissions (valeur, portée, description), dans la limite d'un nombre maximum de permissions par rôle.
- **Utilisateurs** (`admin.users.*`) : consulter les utilisateurs et modifier leurs rôles.
- **Audit** (`admin.audit.list`) : vues **Historique** (toutes les actions, filtrables par recherche, type d'événement, statut et période), **Connexions suspectes** (pays différent de la session précédente) et **Pays** (connexions par pays).
- **Supervision des synchros** (`front.admin.sync`) : santé des synchronisations de tous les utilisateurs sur une fenêtre de jours (exécutions, taux de succès, échecs, en cours, durée moyenne, transactions importées, répartition par jour, par fournisseur et par erreur).

Une page sans permission affiche « Vous n'avez pas la permission d'accéder à cette page. »
- **E-mails** (`admin.settings.read`, modification avec `admin.settings.update`) : activer ou couper les e-mails de notification (les codes de connexion et de réinitialisation partent toujours), choisir le fournisseur (SendGrid ou Brevo), le nom et l'adresse d'expéditeur et la clé d'API (chiffrée, jamais réaffichée). Les valeurs enregistrées ici remplacent celles de la configuration du serveur. Un encadré indique le fournisseur réellement utilisé, l'origine des réglages et l'environnement (hors production, les e-mails sont seulement journalisés). **Envoyer un e-mail de test** l'envoie à votre propre adresse.
- **Authentification unique** (`admin.settings.update`) : connecter un fournisseur OpenID Connect (Authelia, Keycloak, tinyauth...). Renseignez le nom et l'icône du bouton de connexion, l'URL de l'émetteur, l'ID et le secret client, et l'URL de redirection (`…/api/v1/auth/oidc/callback`, à déclarer aussi chez le fournisseur). La section **Rôles** permet de limiter la connexion à certains rôles du fournisseur, de donner le rôle superadmin et de faire correspondre des rôles fournisseur à des rôles Fihub, synchronisés à chaque connexion.
