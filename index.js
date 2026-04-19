const express = require('express');
const path = require('path');
const fs = require('fs');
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

const vect_foldere = ["temp", "logs", "backup", "fisiere_uploadate"];
vect_foldere.forEach(f => {
    const c = path.join(__dirname, f);
    if (!fs.existsSync(c)) fs.mkdirSync(c);
});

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
    next();
});

app.use('/resurse', (req, res, next) => {
    if (req.url.endsWith('/') || !req.url.includes('.')) {
        return afisareEroare(res, 403);
    }
    next();
});

app.use('/resurse', express.static(path.join(__dirname, 'resurse')));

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