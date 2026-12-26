<p align="center">
  <a href="https://piofthina.gr">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="public/brand/wordmark-on-dark.png">
      <img src="public/brand/wordmark-on-light.png" width="380" alt="PioFthina">
    </picture>
  </a>
</p>

<h3 align="center">Σύγκριση τιμών εξαρτημάτων PC στην Ελλάδα, με PC Builder που ελέγχει ότι τα κομμάτια ταιριάζουν.</h3>

<p align="center">
  🇬🇷 Ελληνικά · <a href="README.en.md">🇬🇧 English</a>
</p>

<p align="center">
  <a href="https://piofthina.gr"><img src="https://img.shields.io/badge/Live%20site-piofthina.gr-10b981?style=flat-square&logo=cloudflare&logoColor=white" alt="Live site"></a>
  <a href="https://github.com/TeoAmpatzis/PioFthina/actions/workflows/ci.yml"><img src="https://github.com/TeoAmpatzis/PioFthina/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/TeoAmpatzis/PioFthina/actions/workflows/freshness.yml"><img src="https://github.com/TeoAmpatzis/PioFthina/actions/workflows/freshness.yml/badge.svg" alt="Data freshness"></a>
  <a href="https://github.com/TeoAmpatzis/PioFthina/commits/main"><img src="https://img.shields.io/github/last-commit/TeoAmpatzis/PioFthina?style=flat-square&color=ff6a3d" alt="Τελευταίο commit"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-PolyForm%20Noncommercial-6366f1?style=flat-square" alt="Άδεια"></a>
</p>

<p align="center">
  <img src="docs/assets/readme/home-el.jpg" width="880" alt="Η αρχική σελίδα του PioFthina: πες μας το budget, βρίσκουμε το PC">
</p>

## Τι είναι

Το PioFthina μαζεύει τιμές από **Skroutz, BestPrice, Shopflix, e-shop.gr, Plaisio και PowerPC.gr** (και Kotsovolos για laptops), ταξινομεί κάθε προσφορά με βάση αυτό που πληρώνεις πραγματικά (τιμή και μεταφορικά) και κρατά το ιστορικό τιμών. Μπορείς να περιηγηθείς στις κατηγορίες ή να πεις τη χρήση και το budget σου και να πάρεις έως τρία πλήρη PC με κομμάτια που ταιριάζουν μεταξύ τους.

Δεν υπάρχει βάση δεδομένων. Python scrapers στο GitHub Actions μαζεύουν και κανονικοποιούν τα προϊόντα των καταστημάτων αρκετές φορές την ημέρα και κάνουν commit στατικά JSON αρχεία. Μια React εφαρμογή στα Cloudflare Workers (μόνο στατικά αρχεία) τα διαβάζει.

## Τι κάνει

- **Τιμές από πολλά καταστήματα** για 9 κατηγορίες εξαρτημάτων (επεξεργαστές, μητρικές, RAM, κάρτες γραφικών, αποθήκευση, τροφοδοτικά, κουτιά, ψύκτρες, ανεμιστήρες) και 4 περιφερειακά (οθόνες, ποντίκια, ακουστικά, mousepads), και laptops. Κάθε μοντέλο δείχνει την προσφορά κάθε καταστήματος με τα μεταφορικά και το ιστορικό της τιμής του.
- **Οδηγός** (`/guide`): λίγες ερωτήσεις (ολόκληρο PC ή ένα κομμάτι, χρήση, ανάλυση, budget) και απαντά με έως τρία PC ή με τα καλύτερα κομμάτια για το ποσό που έδωσες.
- **PC Builder** (`/builder`): φτιάξε το PC κομμάτι-κομμάτι, με καθοδηγούμενη διαδρομή ή με λίστα. Τα κομμάτια που δεν ταιριάζουν κρύβονται, η κατανάλωση προστίθεται και η ανασκόπηση ομαδοποιεί τα κομμάτια ανά κατάστημα. Μια σύνθεση μοιράζεται με σύνδεσμο ή αντιγράφεται ως κείμενο.
- **Μηχανή συμβατότητας**: ντετερμινιστικοί κανόνες για sockets, τύπο μνήμης, διαστάσεις (μήκος κάρτας, ύψος ψύκτρας, radiators), ισχύ και συνδέσεις τροφοδοτικού, θέσεις αποθήκευσης. Κομμάτια χωρίς επαληθευμένες διαστάσεις δείχνουν «Χωρίς επιβεβαίωση» αντί για εικασία.
- **Προσφορές** (`/deals`): μόνο πραγματικές πτώσεις, δηλαδή τιμές τουλάχιστον 7% κάτω από τη συνηθισμένη τιμή των τελευταίων 30 ημερών. Οι εκπτώσεις που δηλώνουν τα καταστήματα έχουν δικό τους σήμα και δεν μετράνε ως προσφορά.
- **Η λίστα μου** και **Σύγκριση**: αποθήκευσε κομμάτια και βάλε μοντέλα δίπλα-δίπλα.
- **Ελληνικά και αγγλικά**, φωτεινό και σκούρο θέμα, σχεδιασμένο για κινητά από 360 px.

<table>
  <tr>
    <td width="50%"><img src="docs/assets/readme/catalogue-el.jpg" alt="Σελίδα κατηγορίας με φίλτρα"><br><sub><b>Κατηγορίες</b>: φίλτρα, ιστόγραμμα τιμών, ταξινόμηση</sub></td>
    <td width="50%"><img src="docs/assets/readme/builder-el.jpg" alt="PC Builder"><br><sub><b>PC Builder</b>: κομμάτια που ταιριάζουν μεταξύ τους</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/readme/deals-el.jpg" alt="Προσφορές"><br><sub><b>Προσφορές</b>: μόνο πραγματικές πτώσεις τιμής</sub></td>
    <td width="50%"><img src="docs/assets/readme/product-el.jpg" alt="Σελίδα προϊόντος με ιστορικό τιμής"><br><sub><b>Σελίδα προϊόντος</b>: ιστορικό τιμής και συνηθισμένη τιμή 30 ημερών</sub></td>
  </tr>
</table>

## Πώς δουλεύει

```mermaid
flowchart LR
    S["Skroutz · BestPrice · Shopflix · e-shop.gr · Plaisio · PowerPC.gr"] --> P["Python scrapers (GitHub Actions)"]
    P --> J["public/data: στατικά JSON, ιστορικό τιμών"]
    J --> V["Vite build, Cloudflare CDN"]
    V --> A["React + TypeScript SPA"]
    A --> E["Μηχανή συμβατότητας (Web Worker)"]
```

## Τεχνολογίες

React 18, TypeScript, Vite, Tailwind CSS, Lucide. Python (curl_cffi, selectolax) για τους scrapers. Vitest και Playwright για τα τεστ. GitHub Actions για CI και deploy, Cloudflare Workers για hosting.

<details>
<summary><b>Τρέξε το τοπικά</b></summary>

```bash
git clone https://github.com/TeoAmpatzis/PioFthina.git
cd PioFthina
npm install
npm run dev        # http://localhost:5174
npm test           # unit tests (Vitest)
npm run build
```

Οι scrapers είναι προαιρετικοί (Python 3.12):

```bash
python -m venv venv
venv/Scripts/activate        # Unix: source venv/bin/activate
pip install -r scraper/requirements.txt
python scraper/main.py --category gpu
```

</details>

<details>
<summary><b>Δομή του project</b></summary>

```text
.github/workflows/   scrapers, ιστορικό, CI, φρεσκάδα δεδομένων
docs/                κατάσταση project, σημειώσεις, screenshots
public/data/         στατικά JSON: τιμές, μοντέλα, ιστορικό
scraper/             Python scrapers και normalisers
src/components/      σελίδες: κατηγορίες, προϊόν, builder, οδηγός, προσφορές, η λίστα μου
src/engine/          κανόνες συμβατότητας και πίνακες προδιαγραφών
src/lib/             φόρτωση δεδομένων, φίλτρα, λογική τιμών
src/shell/           header, μενού, αρχική, γλώσσα
tests/               unit, compatibility και e2e τεστ
```

</details>

## Άδεια και σημείωμα

Ο κώδικας διατίθεται με την [PolyForm Noncommercial 1.0.0](LICENSE): δωρεάν για προσωπική χρήση, εκπαίδευση και έρευνα· η εμπορική χρήση απαιτεί γραπτή άδεια του δημιουργού. Το όνομα *PioFthina*, το λογότυπο και τα σήματά του δεν επιτρέπεται να χρησιμοποιούνται χωρίς άδεια.

Τα ονόματα προϊόντων, τα λογότυπα, οι τιμές και τα σήματα των καταστημάτων (Skroutz, BestPrice, Shopflix, e-shop.gr, Plaisio, PowerPC.gr, Kotsovolos) ανήκουν στους αντίστοιχους δικαιούχους. Το PioFthina είναι ανεξάρτητο και δεν συνδέεται με κανένα κατάστημα ή κατασκευαστή υλικού ούτε εγκρίνεται από αυτούς. Οι τιμές και τα στοιχεία συλλέγονται από δημοσίως προσβάσιμες σελίδες τρίτων, έχουν ενδεικτικό χαρακτήρα και παρέχονται χωρίς εγγύηση· η τελική τιμή και οι όροι της αγοράς καθορίζονται από το κατάστημα.

<p align="center"><sub>© 2026 Θεόδωρος Αμπατζής (Theodoros Ampatzis)</sub></p>
