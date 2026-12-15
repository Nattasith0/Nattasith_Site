# Nattasith Manochai: Portfolio

My personal portfolio website. I am a third-year Software Engineering student at RMUTL, Chiang Mai, looking for an internship from June 2027 to March 2028.

**Website:** https://nattasith0.github.io/Nattasith_Site/

## What is on the site
- About me, skills and contact
- Four projects: MechaAR, P32, SE-NAV and Agent Wallboard
- English and Thai
- Resume and portfolio in both languages: read them on the page, then download the PDF

## How I made it
I made the design choices myself and used AI to help write the code.

It is plain HTML, CSS and JavaScript. There are no npm packages and no build step.

## Run it on your computer
The text is loaded from `content/*.json`, so you need a small web server. Double-clicking `index.html` will not work.

    python -m http.server 8765

Then open http://127.0.0.1:8765/

## Files

| Path | What it is |
|---|---|
| `index.html` | Home page |
| `project.html?p=<id>` | Project page (`mechaar`, `p32`, `se-nav`, `agent-wallboard`) |
| `css/style.css` | All styles |
| `js/app.js` | Builds the pages from the JSON files, language switch, scroll effects |
| `content/en.json`, `content/th.json` | All text on the site |
| `assets/` | Photo, project screenshots, logos |
| `resume/` | Resume PDF files (English and Thai) |
| `portfolio/` | Portfolio PDF files (English and Thai) |
| `assets/docs/` | Page pictures of those PDFs for the preview window. Make them again if a PDF changes |

Add `?lang=en` or `?lang=th` to the address to choose a language.

Fonts are loaded from Google Fonts.
