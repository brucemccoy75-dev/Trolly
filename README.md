# Acceleration Brothers

A browser game built with plain HTML, CSS and JavaScript. No build step.

## Run locally

Any static file server works:

```sh
python3 -m http.server 8080
# then open http://localhost:8080
```

## Test page (GitHub Pages)

The site deploys to GitHub Pages from the `main` branch via
`.github/workflows/pages.yml`. Once enabled, it is served at:

https://brucemccoy75-dev.github.io/acceleration-brothers/ (after the repo rename)

If the first deploy fails with a Pages error, enable Pages once in the repo:
Settings -> Pages -> Build and deployment -> Source: **GitHub Actions**.
After that every push to `main` redeploys automatically.

## Controls

- Arrow keys or WASD to move
- Space to pause
- Tap or drag on touch screens
