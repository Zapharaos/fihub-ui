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
- **Alertes** : seuil de variation quotidienne (0 à 100 %) et activation de chaque alerte : fortes variations, synchronisation en échec, cours manquants, consentement bancaire expirant.

Une confirmation « Paramètres enregistrés. » s'affiche après chaque modification.

## Notifications (`/notifications`)

Le badge du menu indique le nombre de notifications non lues. Vous pouvez filtrer **Non lues uniquement**, **Marquer comme lu**, **Tout marquer comme lu** ou **Supprimer**.

Types : nouvelle connexion, mot de passe modifié, broker lié, jeton MCP créé, synchronisation terminée ou en échec, forte variation (portefeuille ou actif), cours manquant, consentement bancaire expirant, signal critique de l'analyse.

> Si vous recevez « Nouvelle connexion », « Mot de passe modifié » ou « Jeton MCP créé » sans en être à l'origine, changez votre mot de passe et révoquez vos sessions et jetons.
