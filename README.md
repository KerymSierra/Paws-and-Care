# Paws & Care

Paws & Care is a small, standalone pet-care app for the everyday things that help cats feel their best. The warm, minimal interface is built with HTML, CSS, and vanilla JavaScript; there is no server, account, API key, build step, or paid service.

Project folder: `C:\Users\Dell\OneDrive\Documentos\Paws & Care`

## Open it locally

1. Open the project folder above in File Explorer and double-click `index.html` to open it in a current browser.
2. The dashboard starts with editable example profiles for Onyx, a calico, and Stormi, a black cat.
3. Use the navigation to manage profiles, meals, vet visits and vaccinations, daily care, and weight history.
4. Open **Settings** to save a welcome name, choose the warm-light or soft-dark theme, and set how many days ahead appointments appear in reminders. Use the theme button in the top bar to switch quickly.

On a phone, use the menu button in the top bar to open navigation. To update a pet photo, edit that pet's profile and choose an image from your computer or device. You can replace or remove an existing photo. Large images are resized in the browser before storage.

## What it keeps

- Editable profiles for any number of pets, including photos, birthday, age, breed, gender, and current weight.
- Editable feeding schedules with daily meal check-offs.
- Vet and vaccination dates, notes, and dashboard reminders.
- Daily care checklists and custom tasks.
- A dated weight history for each pet.
- Your welcome name, reminder window, and selected color theme.

The app saves records and photos in this browser's `localStorage`. Nothing is sent to a server. Data is specific to the browser profile and site origin, so it does not automatically transfer between devices. Clearing browser data removes it; keep an independent backup if you need one. GitHub Pages serves the same static files, so the app needs no backend there either.

## Publish this folder with GitHub Pages

Upload `index.html`, `style.css`, `script.js`, and `README.md` together to the root of a GitHub repository (or the chosen Pages publishing folder). Enable GitHub Pages for that folder and open the Pages URL. The HTML uses relative asset paths and the app makes no external network requests.

## Files

- `index.html` — app structure, responsive navigation, and settings.
- `style.css` — the responsive warm-white, cream, soft-black, and orange design.
- `script.js` — pet care features, image handling, themes, and local persistence.
- `README.md` — this guide.
