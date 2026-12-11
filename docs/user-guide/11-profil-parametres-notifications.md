# 11. Profil, paramètres et notifications

## Profil (`/profile`)

### Compte
- **Photo de profil** : importer, remplacer ou supprimer (JPEG, PNG, WebP ou GIF, 5 Mo max).
- **Informations personnelles** : prénom et nom.
- **Session actuelle**.
- **Zone de danger** : **Supprimer le compte** efface définitivement le compte et toutes ses données.

### Sécurité
Changement de mot de passe après vérification par **code à usage unique** envoyé par e-mail : envoyer la demande, saisir le code, choisir le nouveau mot de passe, **Changer**.

### Sessions
Liste des appareils connectés (date de connexion, dernière activité). **Révoquer** une session ou **Déconnecter les autres sessions**.

### MCP
Jetons d'accès personnels pour connecter un client MCP à vos données :
1. **Créer un jeton** : nom et expiration en jours (vide ou 0 = sans expiration).
2. **Copiez-le immédiatement** : il ne sera plus affiché.
3. Ajoutez-le comme en-tête `Authorization: Bearer <jeton>` dans la configuration de votre client.

Chaque jeton affiche son statut (Actif, Expiré, Révoqué), sa date de création et sa dernière utilisation. **Révoquez** tout jeton inutile.

## Paramètres (`/settings`)

- **Apparence** : langue et thème **Clair / Sombre / Système**. Langues disponibles : français, anglais, espagnol, italien, arabe, chinois, coréen, russe, hindi, swahili.
- **Format de date** (sur cet appareil) : selon la langue, Jour/Mois/Année, Mois/Jour/Année, ISO (Année-Mois-Jour), Long.
- **Devise d'analyse** : tous les montants sont convertis dans cette devise pour les statistiques.
- **Masquer tous les montants**.
- **Alertes** : seuil de variation quotidienne (0 à 100 %) et activation de chaque alerte : fortes variations, synchronisation en échec, cours manquants, consentement bancaire expirant.

Une confirmation « Paramètres enregistrés. » s'affiche après chaque modification.

## Notifications (`/notifications`)

Le badge du menu indique le nombre de notifications non lues. Vous pouvez filtrer **Non lues uniquement**, **Marquer comme lu**, **Tout marquer comme lu** ou **Supprimer**.

Types : nouvelle connexion, mot de passe modifié, broker lié, jeton MCP créé, synchronisation terminée ou en échec, forte variation (portefeuille ou actif), cours manquant, consentement bancaire expirant, signal critique de l'analyse.

> Si vous recevez « Nouvelle connexion », « Mot de passe modifié » ou « Jeton MCP créé » sans en être à l'origine, changez votre mot de passe et révoquez vos sessions et jetons.
