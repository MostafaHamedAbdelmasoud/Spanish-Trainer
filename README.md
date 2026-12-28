# Palabras

**Open the app: https://mostafahamedabdelmasoud.github.io/Spanish-Trainer/**

Flashcards and quizzes for your own Spanish words. React, TypeScript and Vite, with no server.

```sh
npm install
npm run dev      # start the app
npm run build    # type-check and build to dist/, ready for any static host
npm test         # import, merge, answer-checking and scheduling tests
```

- Upload `.numbers`, `.xlsx` or `.csv`. Each sheet is a topic: Spanish in the first column, meaning in the second.
- Words and progress are saved in this browser (IndexedDB). Uploading again merges by the Spanish text and keeps progress.
- To move between devices, use My words > Export > Backup with progress, then upload that file on the other device. Backups from the original Palabras page work too.

## Publishing

Every push to `main` tests, builds and publishes the site through `.github/workflows/deploy.yml`. Turn it on once in the GitHub repository: Settings > Pages > Source > GitHub Actions.

`src/lib` holds the logic, `src/screens` the pages, `src/effects.ts` the background and tilt. `public/voice` is the built-in Spanish voice (Sharvard corpus, University of Edinburgh, CC BY 3.0).
