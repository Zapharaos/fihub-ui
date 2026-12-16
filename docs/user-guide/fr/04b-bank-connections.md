# 4 bis. Connexions bancaires (Enable Banking)

Fihub peut importer automatiquement les comptes et les transactions de votre banque grâce à [Enable Banking](https://enablebanking.com), un agrégateur agréé dans le cadre de la directive européenne DSP2 (PSD2). Ce chapitre explique toute la procédure, de la création de votre application jusqu'au renouvellement du consentement.

## 1. Ce que signifie « BYOK »

BYOK signifie *Bring Your Own Key* (« apportez votre propre clé »). Fihub n'a pas de contrat avec Enable Banking en votre nom : c'est **vous** qui créez une application Enable Banking et qui fournissez à Fihub son identifiant (*application ID*) et sa clé privée. Vous restez propriétaire de l'accès : vous pouvez le révoquer à tout moment, côté Fihub comme côté Enable Banking.

## 2. Créer un compte et une application Enable Banking

1. Créez un compte sur le [Control Panel Enable Banking](https://enablebanking.com/cp/applications).
2. Cliquez sur **Register new application** et choisissez l'environnement :
   - **Sandbox** : banques fictives, idéal pour tester sans risque ;
   - **Production** : vos vraies banques (l'application doit être activée par Enable Banking, en général en liant vos propres comptes).
3. Laissez Enable Banking **générer la paire de clés** dans le navigateur, puis **téléchargez le fichier .pem** de la clé privée. Conservez-le précieusement : il n'est pas possible de le télécharger à nouveau.
4. Dans **Allowed redirect URLs**, enregistrez exactement l'URL de redirection affichée (avec un bouton de copie) dans [Profil → Banques](/profile/bank). Elle est de la forme `<adresse de l'API Fihub>/api/v1/bank/callback`.
5. Validez puis notez l'**application ID** (un UUID) affiché sur la fiche de l'application.

## 3. Saisir les identifiants dans Fihub (`/profile/bank`)

Ouvrez [Profil → Banques](/profile/bank), saisissez l'application ID, déposez le fichier `.pem` (il est lu dans votre navigateur, jamais envoyé ailleurs qu'à Fihub), choisissez *Sandbox* ou *Production* selon votre application, puis cliquez sur **Enregistrer**. Fihub vérifie immédiatement les identifiants auprès d'Enable Banking.

## 4. Connecter une banque

1. Cliquez sur **Ajouter une banque**.
2. Choisissez le pays, puis recherchez votre banque dans la liste.
3. Vous êtes redirigé vers votre banque pour vous authentifier et autoriser l'accès en lecture.
4. De retour sur la page **Comptes**, un message confirme la connexion ; les comptes et leurs transactions sont importés.

### Quels comptes sont concernés ?

Enable Banking passe par la directive européenne DSP2, qui oblige les banques à ouvrir uniquement les **comptes de paiement** (compte courant).

- **Livret A, LEP, LDDS et autres livrets** : importés seulement si votre banque choisit de les exposer. Sur l'écran de consentement de la banque, vérifiez qu'ils sont proposés et cochés.
- **PEA, compte-titres (CTO), assurance-vie** : hors du champ de la DSP2, ils ne peuvent pas être connectés. Utilisez l'[import de fichiers](/help/imports) ou la synchronisation d'un courtier.

## 5. Synchronisation automatique

Les connexions actives sont synchronisées automatiquement en arrière-plan (toutes les 6 heures par défaut). Les doublons sont détectés et ignorés. Vous pouvez aussi lancer une synchronisation immédiate avec le bouton **Synchroniser**.

Les comptes importés depuis une banque sont synchronisés **par leur connexion bancaire**, pas par les « Paramètres de synchronisation » (clés API, adresses) des autres comptes. Sur ces comptes, depuis la liste des **Comptes** (menu ⋮ ou bouton ⟳) ou depuis l'en-tête de la page de détail du compte :

- **Synchroniser** lance une synchronisation immédiate de la connexion (tous les comptes de cette banque) ;
- **Connexion bancaire** affiche la banque, le statut de la connexion, la date d'expiration du consentement et la dernière synchronisation, avec un lien **Gérer la connexion** vers `/profile/bank` (renouvellement, suppression).

Chaque synchronisation (manuelle, automatique, ou initiale juste après la connexion) apparaît dans l'**Historique des synchronisations** de chaque compte lié : onglet **Synchronisation** de la page du compte, lien **Historique des synchronisations** de la fenêtre « Connexion bancaire », ou page **Historique des synchros** (fournisseur « Enable Banking »). On y retrouve la date, la durée, le statut, le nombre de transactions importées et de doublons, et l'erreur éventuelle.

## 5 bis. Classement automatique des opérations

À chaque synchronisation, Fihub classe les opérations bancaires importées :

- **Intérêts** (`INTEREST`) : code bancaire ISO 20022 de la famille intérêts (`…-INTR`) ou libellé contenant « intérêts », « interets », « interest » ou « rémunération ». Un intérêt débiteur (agios) est classé en frais.
- **Frais** (`FEE`) : code `CHRG`, `FEES` ou `COMM`, ou libellé contenant « frais », « commission », « cotisation », « agios » ou « fee ».
- **Virements internes** (`TRANSFER_OUT` / `TRANSFER_IN`) : un débit et un crédit de même montant et même devise entre deux de vos comptes, à 3 jours d'écart au plus (ou dont l'IBAN de la contrepartie est celui d'un de vos comptes). Les deux côtés sont reliés : la fiche de l'opération propose « Voir l'autre côté du virement ». Ils ne comptent ni en revenus ni en dépenses.
- Sinon **Dépôt** (`DEPOSIT`, argent entrant) ou **Retrait** (`WITHDRAWAL`, argent sortant).

La fiche d'une opération bancaire affiche aussi la contrepartie, son IBAN, le code d'opération, le code commerçant (MCC) et le libellé brut ; les notes restent un libellé lisible.

**Corriger le type** : modifiez l'opération (bouton « Modifier » ou « Changer le type ») et choisissez un autre type. Le type devient « Type modifié » et n'est plus jamais recalculé par la synchronisation ; les opérations classées automatiquement portent la mention « Classé automatiquement ».

**Tableau de bord** : la carte « Flux bancaires » de l'aperçu montre, sur 12 mois, les revenus, les dépenses et le solde net mensuels de vos comptes bancaires, convertis dans votre devise d'analyse. Les virements internes sont exclus, les intérêts comptent en revenus (et apparaissent aussi dans « Dividendes & intérêts »), les frais en dépenses. Sans compte bancaire, la carte propose de connecter une banque.

## 6. Expiration du consentement (DSP2)

La réglementation DSP2 limite la durée d'un consentement d'accès aux comptes : selon la banque, **entre 90 et 180 jours**. La date d'expiration est affichée pour chaque connexion (« expire dans N j »).

Fihub vous prévient par notification **14 jours, 7 jours et 1 jour** avant l'expiration (J-14, J-7, J-1), puis lorsque le consentement a expiré. Un bandeau s'affiche aussi en haut de l'application avec un bouton **Reconnecter**.

## 7. Renouveler le consentement

Cliquez sur **Reconnecter** dans le bandeau ou sur **Renouveler** dans la liste des connexions : vous repassez par l'authentification de votre banque et une nouvelle période de consentement commence. Vos comptes et votre historique sont conservés.

## 8. Révoquer ou supprimer

- **Supprimer une connexion** révoque la session chez Enable Banking. Les comptes et transactions déjà importés sont conservés ; cochez « Archiver les comptes » pour les masquer.
- **Supprimer les identifiants** efface votre application ID et votre clé de Fihub.
- Vous pouvez aussi révoquer l'accès depuis le Control Panel Enable Banking ou depuis votre banque.

## 9. Dépannage

- `bank-credentials-invalid` : Enable Banking refuse l'application ID ou la clé. Vérifiez que la clé correspond à l'application et que l'environnement (sandbox/production) est le bon.
- `bank-credentials-missing` : aucun identifiant enregistré ; saisissez-les dans Profil → Banques.
- `bank-private-key-invalid` : le fichier n'est pas une clé privée PEM valide (il doit commencer par `-----BEGIN PRIVATE KEY-----` ou `-----BEGIN RSA PRIVATE KEY-----`).
- `bank-environment-invalid` : choisissez « Sandbox » ou « Production ».
- `bank-session-expired` : le consentement a expiré ; renouvelez la connexion.
- `bank-state-invalid` : le retour de la banque a pris trop de temps (plus de 15 minutes) ou a déjà été utilisé ; recommencez l'ajout.
- `bank-country-invalid` / `bank-aspsp-invalid` : pays ou banque inconnus ; choisissez-les dans la liste.
- Erreur 503 : Enable Banking ou la banque est momentanément indisponible ; réessayez plus tard.
- Erreur de redirection chez Enable Banking : l'URL de redirection enregistrée ne correspond pas exactement à celle affichée dans Profil → Banques.

## 10. Sécurité

Votre clé privée est chiffrée (AES-256-GCM) avant d'être stockée et n'est **jamais réaffichée** : Fihub ne montre que l'application ID et une empreinte partielle. L'accès accordé par la banque est en **lecture seule** : aucun paiement ne peut être initié. Vos identifiants bancaires sont saisis uniquement sur le site de votre banque, jamais dans Fihub.
