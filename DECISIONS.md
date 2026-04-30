# Décisions techniques

## Routing: HashRouter
`HashRouter` est utilisé (plutôt que `BrowserRouter`) car Electron charge les fichiers localement via `file://`, ce qui est incompatible avec les routes basées sur le chemin. Le hash (#) fonctionne dans les deux cas (dev HMR et prod).

## Pas de base de données locale
Les données vivent exclusivement dans Google Sheets. Un cache en lecture seule est stocké dans `electron-store` pour la résilience hors-ligne (clé `cache.projects`).

## Types dupliqués main/renderer
Les types `Project`, `SchemaQuestion`, `FieldKey` sont définis deux fois (dans `src/main/types.ts` et `src/renderer/lib/schema.ts`). Ceci est intentionnel : le processus main et le renderer sont des bundles séparés et ne peuvent pas partager de module directement. Une alternative serait un dossier `src/shared/` mais cela complexifie la config electron-vite.

## Logique d'import dupliquée
`applyMappingToRows` existe dans `src/main/importer.ts` (pour les tests unitaires éventuels) et dans `src/renderer/lib/importerRenderer.ts` (pour le preview côté UI sans IPC). Décision : éviter un aller-retour IPC pour chaque recalcul de preview.

## Pas d'electron-forge
`electron-builder` est utilisé à la place d'electron-forge pour sa simplicité de configuration YAML/JSON et sa compatibilité éprouvée avec macOS DMG + Windows NSIS.

## `google-auth-library` plutôt que le flow OAuth manuel
La bibliothèque gère nativement la génération d'URL, l'échange de code, le refresh token et la vérification d'expiration.

## Pas de state management externe (Redux, Zustand)
L'état est géré localement dans chaque route via `useState`. Les données du sheet sont re-fetched à chaque montage de route. Suffisant pour ce volume de données (≤ 50 projets).

## `electron-store` pour les tokens OAuth
Plus simple et plus sûr que de stocker les tokens dans un fichier JSON plat. La clé `google.tokens` est chiffrée sur certaines plateformes par `electron-store` selon la configuration système.
