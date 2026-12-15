# 11. Profil, paramètres et notifications

## Profil (`/profile`)

### Compte
- **Photo de profil** : importer, remplacer ou supprimer (JPEG, PNG, WebP ou GIF, 5 Mo max).
- **Informations personnelles** : prénom et nom. L'e-mail y est affiché mais se modifie depuis **Sécurité**.
- **Session actuelle**.
- **Zone de danger** : **Supprimer le compte** efface définitivement le compte et toutes ses données.

### Sécurité

Une ligne par réglage : adresse e-mail, mot de passe, authentification à deux facteurs et, une fois celle-ci activée, codes de récupération. Le changement d'e-mail ou de mot de passe et l'activation de l'authentification à deux facteurs s'ouvrent sur leur propre page, en étapes.

#### Authentification à deux facteurs
Protégez votre compte avec un code issu d'une application d'authentification (Google Authenticator, Microsoft Authenticator, Aegis, 1Password...) en plus du mot de passe. Elle est facultative.

1. **Activer** ouvre une page en deux étapes. Étape 1, **Associer votre application** : un QR code s'affiche.
2. Scannez-le avec votre application (ou saisissez la clé affichée en dessous).
3. Saisissez le code à 6 chiffres affiché par l'application, puis **Activer**.
4. Étape 2, **Enregistrez les codes de récupération** : ils ne sont affichés qu'une fois. Chacun permet de vous connecter une fois si vous perdez votre téléphone. Copiez-les ou téléchargez-les et conservez-les en lieu sûr.

Une fois activée, la connexion demande le code de l'application après le mot de passe. Sans votre téléphone, choisissez **Utiliser un code de récupération**.

- **Codes de récupération** > **Régénérer** (code de l'application requis) : les anciens ne fonctionnent plus. À faire quand il en reste peu.
- **Désactiver** (code de l'application ou code de récupération requis).

Si vous perdez à la fois votre téléphone et vos codes de récupération, contactez l'administrateur de votre instance Fihub.

#### Adresse e-mail
**Modifier** ouvre une page en trois étapes :
1. **Vérification** : si l'authentification à deux facteurs est activée, saisissez le code de votre application d'authentification. Sinon, cliquez sur **M'envoyer un code par e-mail** (envoyé à votre adresse actuelle) et saisissez-le.
2. **Nouvelle adresse** : saisissez-la puis **Envoyer un code** : un code est envoyé à la nouvelle adresse.
3. **Confirmation** : saisissez ce code. L'e-mail est modifié et une notification **Adresse e-mail modifiée** est créée.

#### Mot de passe
**Modifier** ouvre une page en deux étapes :
1. **Vérification** : si l'authentification à deux facteurs est activée, saisissez le code de votre application d'authentification (aucun e-mail n'est envoyé). Sinon, cliquez sur **M'envoyer un code par e-mail** et saisissez le code reçu.
2. **Nouveau mot de passe** : choisissez-le et confirmez-le, puis **Changer**.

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
- **Paramètres de notification** : lien vers la page qui regroupe les alertes, les canaux et les règles d'envoi (voir ci-dessous).

Une confirmation « Paramètres enregistrés. » s'affiche après chaque modification.

## Paramètres de notification (`/settings/notifications`)

Accessible depuis **Paramètres** ou le bouton **Paramètres de notification** de la page Notifications. Les notifications s'affichent toujours dans Fihub ; cette page décide quelles alertes existent et si elles doivent aussi partir ailleurs. Chaque modification est enregistrée immédiatement.

### Ce qui déclenche une alerte
Activez ou désactivez chaque alerte : **Fortes variations** (avec le **seuil de variation quotidienne**, de 0 à 100 %), **Synchronisation en échec**, **Cours manquants**, **Consentement bancaire expirant**. Une alerte désactivée n'est jamais créée, ni dans l'application ni sur vos canaux.

### Récapitulatifs
Des résumés facultatifs (désactivés par défaut) de l'évolution de votre portefeuille :

- **Récap quotidien** : chaque matin, la journée de la veille.
- **Récap hebdomadaire** : chaque lundi, la semaine écoulée (lundi à dimanche).
- **Récap mensuel** : le 1er de chaque mois, le mois écoulé.

Chacun indique la valeur du portefeuille en fin de période, sa variation hors versements et retraits (en montant et en %), le montant net versé, ainsi que la meilleure et la moins bonne ligne sur la période. Ils sont calculés avec les derniers cours connus au moment de l'envoi. Comme les autres notifications, ils s'affichent dans l'application et peuvent être envoyés sur vos canaux via la catégorie **Récapitulatifs** des règles d'envoi.

### Canaux
Un canal est un endroit en dehors de Fihub où recevoir vos notifications. **Créer** ouvre un formulaire :

- **Où envoyer** : **E-mail** (votre adresse de compte), **Discord**, **Slack** ou **Webhook** (tout service capable de recevoir un POST JSON). Le type ne change plus une fois le canal créé.
- **Nom du canal** : pour le reconnaître, par exemple « Discord perso ».
- **Adresse du webhook** (sauf e-mail) : une adresse `https`. Dans Discord : paramètres du salon > Intégrations > Webhooks > Nouveau webhook. Dans Slack : créez un *Incoming Webhook*. L'adresse est chiffrée et n'est plus affichée en entier ; laissez le champ vide en modification pour la conserver.
- **Nom de l'expéditeur** et **Image de l'expéditeur** (sauf e-mail) : Fihub et l'icône Fihub par défaut.
- **Actif** : met le canal en pause sans le supprimer.

**Tester** envoie un message d'essai, depuis le formulaire (même avant d'enregistrer) ou depuis la liste.

Un webhook reçoit pour chaque notification un JSON de la forme `{"type", "title", "text", "data", "created_at", "username", "icon_url"}`.

### Règles d'envoi
Un tableau croise les notifications (lignes) et vos canaux (colonnes). Pour chaque case : **Désactivé**, **Immédiat**, **Quotidien** ou **Hebdomadaire**.

- **Toutes les notifications** fixe la valeur par défaut d'un canal ; sans règle, un canal ne reçoit rien.
- Dépliez une **catégorie** (Sécurité, Synchronisation, Alertes du portefeuille, Connexions bancaires, Analyse du portefeuille, Récapitulatifs) pour régler chaque **événement**.
- **Hériter** reprend la valeur de la ligne au-dessus ; le choix le plus précis l'emporte (événement, puis catégorie, puis toutes).
- **Immédiat** arrive en général en moins d'une minute. **Quotidien** regroupe tout dans un résumé envoyé chaque jour à 8 h (UTC), **Hebdomadaire** le lundi à 8 h (UTC).
- Les lignes d'une alerte désactivée plus haut sont grisées : elle n'est jamais déclenchée.

> Les e-mails de notification peuvent être coupés par l'administrateur de l'instance. Les codes de connexion et de réinitialisation du mot de passe sont toujours envoyés.

## Notifications (`/notifications`)

Le badge du menu indique le nombre de notifications non lues. Vous pouvez filtrer **Non lues uniquement**, **Marquer comme lu**, **Tout marquer comme lu** ou **Supprimer**.

Types : nouvelle connexion, mot de passe modifié, adresse e-mail modifiée, double authentification activée ou désactivée, code de récupération utilisé, broker lié, jeton MCP créé, synchronisation terminée ou en échec, forte variation (portefeuille ou actif), cours manquant, consentement bancaire expirant, signal critique de l'analyse, récapitulatifs quotidien, hebdomadaire et mensuel.

> Si vous recevez « Nouvelle connexion », « Mot de passe modifié », « Adresse e-mail modifiée », « Code de récupération utilisé » ou « Jeton MCP créé » sans en être à l'origine, changez votre mot de passe et révoquez vos sessions et jetons.
