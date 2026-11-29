# Promises and Predictions

Public website for the Promises and Predictions Android app. Hosted on GitHub Pages at
[https://promisesandpredictions.github.io/](https://promisesandpredictions.github.io/).

This is a static site. It does not run a server of its own. The proof page reads
a single public record from Supabase (`public.entry_proof`) with the project's
publishable key, which is safe to use in the browser. Row Level Security and the
function itself keep author names off this page.

## Pages

- `/` — short introduction to the app
- `/get/` — how to install the Android APK (direct download until the Play Store listing is ready)
- `/p/?id=<uuid>` — canonical proof page for a promise (pink preview image)
- `/r/?id=<uuid>` — canonical proof page for a prediction (cornflower-blue preview image)
- `/p/<uuid>` and `/r/<uuid>` — pretty proof links; GitHub Pages has no router, so `404.html` redirects these to `/p/?id=<uuid>` or `/r/?id=<uuid>`

Both proof pages use the same script and will verify any entry id through `entry_proof`, so an older `/p/` link to a prediction still works.

Demo modes (no network): [`/p/?mock=verified`](https://promisesandpredictions.github.io/p/?mock=verified),
[`/p/?mock=not-found`](https://promisesandpredictions.github.io/p/?mock=not-found),
[`/r/?mock=verified`](https://promisesandpredictions.github.io/r/?mock=verified) and
[`/r/?mock=not-found`](https://promisesandpredictions.github.io/r/?mock=not-found).

Privacy policy: [promises-and-predictions-legal](https://github.com/promisesandpredictions/promises-and-predictions-legal/blob/main/privacy-policy.md).

## Download

The Get the app button points to this repository's
[latest GitHub Release](https://github.com/promisesandpredictions/promisesandpredictions.github.io/releases/latest).
Attach the Android APKs to a release for that link to work.

## Link previews

Open Graph tags are static per path, because a static host cannot change the
title or image per entry. Promise links under `/p/` use the pink preview image
`/assets/icon-1024.png`. Prediction links under `/r/` use the cornflower-blue
preview image `/assets/icon-1024-cornflower.png`. Facebook caches previews; use
the [Sharing Debugger](https://developers.facebook.com/tools/debug/) "Scrape
Again" button to refresh a link after an update.

## Local preview

From this folder:

```
python3 -m http.server 8080
```

Then open http://127.0.0.1:8080/. Python's built-in server does not serve
`404.html` for missing paths the way GitHub Pages does, so pretty `/p/<uuid>`
and `/r/<uuid>` links need Pages (or a server that falls back to `404.html`)
to redirect.
