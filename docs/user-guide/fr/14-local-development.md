# 14. Lancer l'interface en local

L'interface est une application Angular (avec rendu côté serveur). Elle nécessite l'API Fihub, attendue par défaut sur `http://localhost:8080` (voir `src/environments/environment.ts`).

## Prérequis
- Node.js et npm (version compatible avec Angular 21).
- Une instance de l'API Fihub accessible.

## Démarrage

```bash
npm install
npm start          # équivaut à ng serve
```

Ouvrez ensuite http://localhost:4200/ ; l'application se recharge à chaque modification.

## Autres commandes

| Commande | Rôle |
|---|---|
| `npm run build` | Build de production dans `dist/` |
| `npm run serve:ssr:fihub-ui` | Sert le build avec le rendu serveur |
| `npm test` | Tests unitaires (Jest) |
| `npm run lint` | Analyse ESLint |

Pour pointer vers une autre API, modifiez `apiUrl` dans `src/environments/environment.ts` (ou `environment.prod.ts` pour la production).
