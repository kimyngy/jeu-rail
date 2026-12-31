# Corail Express

Un niveau de jeu en 3D, réalisé avec Babylon.js. Le plongeur sort de son hôtel, traverse l'île, monte dans une navette jaune et descend sur des rails sous la mer jusqu'à la grande baleine. En chemin, il remplit un album photo.

## Lancer le jeu

Il faut [Node.js](https://nodejs.org/).

```
npm install
npm run dev
```

Ouvrir ensuite l'adresse affichée dans le terminal.

## Commandes

| Touche | Action |
|---|---|
| Flèches (ou Z Q S D) | marcher, tourner |
| Cliquer-glisser | regarder autour de soi |
| E | monter dans la navette, en descendre (à l'arrêt) |
| Espace | démarrer, arrêter la navette |
| Clic | photographier un sujet, actionner le levier |
| P | ouvrir l'album |
| V | vue depuis le casque |

## Le voyage

1. Un billet d'embarquement présente le jeu.
2. Départ dans la chambre de l'Hôtel Corail, puis traversée de l'île jusqu'au quai.
3. Plongée à travers cinq mondes : la forêt d'algues, le village des crabes, la grotte aux méduses, le volcan à bulles et le sanctuaire de la baleine.
4. Une porte barre la voie : il faut descendre et actionner le levier.
5. La grande baleine et son bébé viennent à la rencontre du plongeur.

## La mission photo

Dix sujets à photographier sous l'eau, dans l'ordre que l'on veut : un hippocampe, le crabe à chapeau, le crabe à nœud, une méduse, une tortue, une raie, un poisson, la baleine, le coquillage à perle et une étoile de mer.

Dans chaque monde, les sujets que l'on peut y trouver prennent sa couleur dans la liste.

## Technique

- TypeScript, Vite et Babylon.js.
- Rails construits à partir d'un tracé original (spline de Catmull-Rom) et par extrusion, avec spirales et pentes.
- Décors et personnages construits par le code ; textures dessinées dans des canvas.
- Baleines : modèle GLB animé.
- Particules : bulles et eau de la fontaine.
- Réglages principaux dans `src/wagon/config.ts`.

## Crédits

- Baleine animée : « Low poly animated Cartoon Whale » par Blue Colossus Studio (Sketchfab), licence [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Textures de métal (`public/textures/iron`) : fournies par le cours.
