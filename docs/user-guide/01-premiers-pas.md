# 1. Premiers pas

## Page d'accueil

La page d'accueil (`/`) présente Fihub et propose **Se connecter** ou **S'inscrire**. Elle n'est visible que si vous n'êtes pas connecté. Le pied de page donne accès aux **Conditions** (`/terms`) et à la **Confidentialité** (`/privacy`).

## Créer un compte (`/auth/register`)

1. Renseignez **Prénom**, **Nom** et **E-mail**.
2. Choisissez un **mot de passe** puis saisissez-le à nouveau dans **Confirmation**.
   - Entre 8 et 64 caractères.
   - Un indicateur (Faible / Moyen / Fort) et des suggestions vous guident : au moins une minuscule, une majuscule, un chiffre, 8 caractères minimum.
3. Cochez **« J'accepte les conditions d'utilisation et la politique de confidentialité »** (obligatoire).
4. Cliquez sur **S'inscrire**. Le message « Votre compte a été créé. » confirme l'inscription.

Erreurs fréquentes : « Cet e-mail est déjà utilisé », « La confirmation ne correspond pas au mot de passe », « Vous devez accepter les conditions d'utilisation ».

## Se connecter (`/auth`)

Saisissez votre e-mail et votre mot de passe puis **Se connecter**. En cas d'erreur : « E-mail ou mot de passe invalide. »

Lorsque votre session expire, vous êtes renvoyé vers la connexion avec le message « Votre session a expiré. Veuillez vous reconnecter. » Une connexion depuis un nouvel appareil génère une notification **Nouvelle connexion**.

## Mot de passe oublié (`/auth/password`)

La réinitialisation se fait par **code de vérification envoyé par e-mail** :

1. Saisissez votre e-mail et cliquez sur **Envoyer la demande**.
2. Recopiez le **code de vérification** reçu puis **Vérifier**.
3. Si l'authentification à deux facteurs est activée sur le compte, saisissez le code de votre application d'authentification (ou choisissez **Utiliser un code de récupération**). Le code reçu par e-mail ne suffit pas : une personne ayant accès à votre boîte mail ne peut pas prendre le contrôle de votre compte.
4. Choisissez un nouveau mot de passe et validez avec **Réinitialiser**.

Si un code a déjà été envoyé, l'application vous l'indique. Si la demande a expiré, recommencez depuis l'étape 1.

## Se déconnecter

Utilisez **Se déconnecter** dans le menu de l'application. Vous pouvez aussi fermer vos sessions à distance depuis **Profil > Sessions** ([chapitre 11](11-profil-parametres-notifications.md)).
