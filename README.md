# Lajintunnistus

**Avaa sovellus: [joukops.github.io/lajintunnistus](https://joukops.github.io/lajintunnistus/)**

Lajintunnistusharjoittelu puhelimeen. 377 lajia (linnut, nisäkkäät, matelijat ja sammakot, kalat, hyönteiset, kasvit, sammalet, sienet, jäkälät) kuvista, äänistä ja jäljistä, kertausalgoritmilla.

## Ominaisuudet
- **Päivän kertaus** (FSRS-algoritmi): väärin menneet palaavat pian, osatut harvenevat.
- **Tahti**: tenttipäivän voi asettaa, jolloin uusien lajien määrä päivässä lasketaan niin, että kaikki on opittu ja kertausaikaa jää. Ilman päivää 3/5/10/15 lajia päivässä.
- **Kysymystyypit**: kuva (kuukausi, sukupuoli ja paikka näkyvät), ääni (vain listan *-lajit ja ”vain äänestä” -lajit), jäljet ja jätökset (nisäkkäiden *-lajit), kasvien elinympäristöt.
- **Tenttiharjoitus**: koe ilman vihjeitä, monivalinta tai kirjoitettu nimi, tulos ryhmittäin.
- **Ryhmävälilehdet** kaikissa näkymissä. **Linnut**: valinnaisesti kaikki Suomessa säännöllisesti havaitut lajit (harvinaisuusraja asetuksista).
- **Opetustila**: noin 10 kuvaa eri asuista ja kehitysvaiheista (pyyhkäisy, nipistyszoomaus), tuntomerkit listana ja koiras/naaras/nuori-valitsin lajeille, joilla sukupuolet eroavat selvästi.
- **Lajikortti**: tuntomerkit, sekoitettavat lajit, kuvat vuodenajoittain, havainnot kuukausittain (muuttoajat), levinneisyyskartta, Wikipedia.
- **Kartta**: tuoreimmat havainnot Suomesta tai Euroopasta (24 h / 7 vrk / 30 vrk), lajeittain tai ryhmittäin.
- **Maastotila**: tumma, isot napit, listan lajit, joita tähän aikaan havaitaan; havaintojen kirjaus; offline-paketti.
- Asennettava verkkosovellus (PWA), toimii offline-tilassa ladatuilla kuvilla.

## Tietolähteet
- Lajilista: `scripts/lajilista.csv`, tuntomerkit `scripts/hints.py` ja `scripts/features.py`.
- Kuvat, havainnot, kartta, kuukausijakaumat: [iNaturalist API](https://api.inaturalist.org/v1/docs/) (ei avainta).
- Äänet: [xeno-canto API v3](https://xeno-canto.org/explore/api) (avain) ja iNaturalist-äänitteet varalla.
- Pohjakartta: OpenStreetMap.

## xeno-canto-avain pysyy salassa
Avainta ei ole koodissa eikä sovelluksessa. GitHub Action `Päivitä aineisto` hakee äänitteet kerran kuussa ja tallentaa vain äänitelistan (`data/sounds.json`).
1. GitHub: *Settings → Secrets and variables → Actions → New repository secret*, nimi `XC_API_KEY`.
2. *Actions → Päivitä aineisto → Run workflow*.

## Julkaisu
*Settings → Pages → Source: GitHub Actions*. Jokainen push `main`-haaraan julkaisee sovelluksen osoitteeseen `https://<käyttäjä>.github.io/<repo>/`. Puhelimessa: avaa osoite ja valitse *Lisää kotivalikkoon*.

## Kehitys
Ei käännösvaihetta. `python3 -m http.server` hakemistossa ja avaa http://localhost:8000.
Lajilistan muutokset: muokkaa `scripts/lajilista.csv` tai `scripts/hints.py` ja aja `python3 scripts/build_species.py`.
Edistyminen tallentuu selaimeen; varmuuskopio asetuksista.
