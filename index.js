const express = require('express');
const path = require('path');
const fs = require('fs');
const sass = require('sass');
const sharp = require('sharp');
const app = express();

let obGlobal = { obErori: null };

function initErori() {
    const continut = fs.readFileSync(path.join(__dirname, 'erori.json'), 'utf8');
    obGlobal.obErori = JSON.parse(continut);
    const cb = obGlobal.obErori.cale_baza;
    obGlobal.obErori.info_erori.forEach(e => e.imagine = cb + '/' + e.imagine);
    obGlobal.obErori.eroare_default.imagine = cb + '/' + obGlobal.obErori.eroare_default.imagine;
}
initErori();

obGlobal.folderScss = path.join(__dirname, 'resurse/scss');
obGlobal.folderCss = path.join(__dirname, 'resurse/css');
const folderBackupCss = path.join(__dirname, 'backup/resurse/css');

const vect_foldere = ["temp", "logs", "backup", "fisiere_uploadate", folderBackupCss];
vect_foldere.forEach(f => {
    const c = path.isAbsolute(f) ? f : path.join(__dirname, f);
    if (!fs.existsSync(c)) {
        fs.mkdirSync(c, { recursive: true });
    }
});

function compileazaScss(caleScss, caleCss) {
    try {
        let absoluteScss = path.isAbsolute(caleScss) ? caleScss : path.join(obGlobal.folderScss, caleScss);
        let absoluteCss = caleCss ? (path.isAbsolute(caleCss) ? caleCss : path.join(obGlobal.folderCss, caleCss)) : path.join(obGlobal.folderCss, path.basename(absoluteScss, '.scss') + '.css');

        if (fs.existsSync(absoluteCss)) {
            let numeFisier = path.basename(absoluteCss);
            let numeFisierBackup = numeFisier.replace('.css', `_${Date.now()}.css`);
            fs.copyFileSync(absoluteCss, path.join(folderBackupCss, numeFisierBackup));
        }

        let rez = sass.compile(absoluteScss);
        fs.writeFileSync(absoluteCss, rez.css);
        console.log(`[SCSS] Compilat: ${path.basename(absoluteScss)}`);
    } catch (err) {
        console.error(`[Eroare SCSS] Pentru ${caleScss}:`, err.message);
    }
}

if (fs.existsSync(obGlobal.folderScss)) {
    fs.writeFileSync(path.join(obGlobal.folderScss, '_variabile_animate.scss'), `$nr-imagini: 3;`);
    fs.readdirSync(obGlobal.folderScss).forEach(fisier => {
        if (fisier.endsWith('.scss') && !fisier.startsWith('_')) compileazaScss(fisier);
    });

    fs.watch(obGlobal.folderScss, (event, fisier) => {
        if (event === 'change' && fisier.endsWith('.scss')) compileazaScss(fisier);
    });
}

let dateGalerie = { imagini: [] };
try {
    dateGalerie = JSON.parse(fs.readFileSync(path.join(__dirname, 'galerie.json'), 'utf8'));
    dateGalerie.imagini.forEach(img => {
        let caleAbs = path.join(__dirname, dateGalerie.cale_galerie, img.cale_imagine);
        let numeFaraExt = path.parse(img.cale_imagine).name;
        let ext = path.parse(img.cale_imagine).ext;

        if (fs.existsSync(caleAbs)) {
            let caleMediu = path.join(__dirname, dateGalerie.cale_galerie, `${numeFaraExt}-mediu${ext}`);
            let caleMic = path.join(__dirname, dateGalerie.cale_galerie, `${numeFaraExt}-mic${ext}`);
            if (!fs.existsSync(caleMediu)) sharp(caleAbs).resize(400).toFile(caleMediu);
            if (!fs.existsSync(caleMic)) sharp(caleAbs).resize(200).toFile(caleMic);
        }
    });
} catch (e) { console.log("Eroare Galerie/Sharp:", e.message); }


function afisareEroare(res, id, titlu, text, img) {
    let e = (id ? obGlobal.obErori.info_erori.find(err => err.identificator == id) : null)
        || obGlobal.obErori.eroare_default;
    let statusCod = (e.status && id) ? id : 200;

    res.status(statusCod).render('pagini/eroare', {
        titlu: titlu || e.titlu,
        text: text || e.text,
        imagine: img || e.imagine
    });
}

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use((req, res, next) => {
    res.locals.ip = req.ip;

    // 1. Logica pentru Galeria Statică (Sferturi de oră)
    let minutCurent = new Date().getMinutes();
    let sfertCurent = (minutCurent < 15) ? 1 : (minutCurent < 30) ? 2 : (minutCurent < 45) ? 3 : 4;
    res.locals.cale_galerie = dateGalerie.cale_galerie || '/resurse/imagini/galerie';
    res.locals.imaginiGalerie = dateGalerie.imagini.filter(img => img.sfert_ora == sfertCurent).slice(0, 10);

    // 2. Logica pentru Galeria Animată (Nr random divizibil cu 3 + Offset)
    let nrTotalImagini = dateGalerie.imagini.length;
    let optiuniAnim = [3, 6, 9, 12, 15].filter(x => x <= nrTotalImagini);
    let nrImaginiAnim = optiuniAnim[Math.floor(Math.random() * optiuniAnim.length)] || 0;

    // --- MODIFICARE AICI: CALCUL OFFSET ALEATOR ---
    // Calculăm cât de mult ne putem "deplasat" în vector astfel încât 
    // să mai putem lua încă 'nrImaginiAnim' poze consecutive.
    let offsetMaxim = nrTotalImagini - nrImaginiAnim;
    let offsetAleator = Math.floor(Math.random() * (offsetMaxim + 1));

    // Luăm pozele consecutive folosind offset-ul calculat
    res.locals.imaginiAnimata = dateGalerie.imagini.slice(offsetAleator, offsetAleator + nrImaginiAnim);
    res.locals.nrImagini = nrImaginiAnim;
    // ----------------------------------------------

    // 3. Generare SASS dinamic
    // Scriem variabila în fișierul SASS
    fs.writeFileSync(path.join(obGlobal.folderScss, '_variabile_animate.scss'), `$nr-imagini: ${nrImaginiAnim};`);

    // Re-compilăm CSS-ul doar dacă avem imagini de afișat
    if (nrImaginiAnim > 0) {
        compileazaScss('galerie-animata.scss');
    }

    next();
});

app.use('/resurse', express.static(path.join(__dirname, 'resurse')));

app.use('/resurse', (req, res, next) => {
    if (req.url.endsWith('/') || !req.url.includes('.')) {
        return afisareEroare(res, 403);
    }
    next();
});

app.get(['/', '/index', '/home'], (req, res) => res.render('pagini/index'));

app.get('/favicon.ico', (req, res) => {
    res.sendFile(path.join(__dirname, 'resurse/imagini/favicon/favicon.ico'));
});

app.get(/\/resurse\/.*/, (req, res) => {
    afisareEroare(res, 403);
});

app.get(/\.ejs$/, (req, res) => {
    afisareEroare(res, 400);
});

app.get(/^.*/, (req, res) => {
    let pagina = req.path.substring(1) || 'index';
    res.render('pagini/' + pagina, (err, html) => {
        if (err) {
            if (err.message.includes("Failed to lookup view")) afisareEroare(res, 404);
            else afisareEroare(res, 500);
        } else {
            res.send(html);
        }
    });
});

app.listen(8080, () => {
    console.log("GATA! Serverul e online la http://localhost:8080");
    console.log("--- Informații Căi ---");
    console.log("Cale folder index.js (__dirname):", __dirname);
    console.log("Cale fișier (__filename):", __filename);
    console.log("Folder curent de lucru (process.cwd()):", process.cwd());
    console.log("----------------------");
});