# minimo · YFAI — projekt pro Claude Code

Firemní portál interních webových aplikací YFAI. Tohle je ŽIVÁ aplikace, kterou
vyvíjíme — starý repozitář `Nakupni-pozadavky` je jen archiv, nesahej na něj.
Tento soubor čteš automaticky u každého úkolu — drž se ho.

Majitel projektu (David) není programátor. Vysvětluj změny česky a lidsky.

## Co portál dělá
Jedno přihlášení platí pro všechny moduly. Na rozcestníku jsou dlaždice a každý
modul je vlastní stránka.

## Struktura — JEDNA STRÁNKA = JEDEN MODUL
- `index.html` — rozcestník: přihlášení a dlaždice modulů (pole `MODULES`)
- `nakup.html` — Nákupní požadavky. Otevřený PŘÍMO (stará záložka/zástupce, bez referreru
  z portálu a bez ?/#) se hned přesměruje na `index.html` — systém se má vždy otevírat
  na hlavní stránce (11/2026). Proklik z portálu i F5 v Nákupu zůstanou.
- `dovolenky.html` — Plánování směn a přítomnosti
- `opravy.html` — Externí opravy (zatím vidí jen správce podle e-mailu)
- `engineering.html` — Engineering: prostoje, KPI, import ze Symesticu
  (vidí správci a lidé s pozicí PE nebo PE coordinator)
- `shopfloor.html` — Shopfloor walk: nálezy z obchůzky s plant manažerem
  (vidí správci a PE koordinátoři; komukoli dalšímu přístup přidá David v Nastavení)
- `lama.html` — Úkoly pro LAMA AGENCY: úkoly pro externí agenturu
  (vidí jen správci; komukoli dalšímu přístup přidá David v Nastavení)
  **Tentýž soubor slouží i záložce 📋 Požadavky na správce v Plánování směn** (David, 10/2026):
  `dovolenky.html` ho vkládá jako `lama.html?mode=plan&embed=1` (iframe v `#tasks-host` MIMO
  `#app`, ať se při překreslení Plánování znovu nenačítá). V režimu plan: VLASTNÍ úkoly v kolekci
  `plan_tasks`, čítač `meta/plancfg`, přílohy `plantasks/…`, jedna záložka `plan`; přístup má
  každý, kdo v Plánování smí zapisovat v jakékoli sekci (jen sebe / všechny) — `planAccess`
  v lama.html a `canPlanTasks` v dovolenky.html musí zůstat shodné. E-maily: `functions/index.js`
  (`SOURCES.plan`, funkce planNewTask/planDone/planDaily). Nekopíruj LAMA do dovolenky.html.
- `nastaveni.html` — uživatelé, úrovně a přístupy k modulům
- `header.js` + `header.css` — SPOLEČNÁ hlavička všech modulů.
  Nová stránka ji vykreslí přes `window.uheaderHTML({module, cur, user, level,
  logoutAttr, modules})`. Když přidáváš modul, přidej odkaz i sem.

Nový modul = nová stránka + dlaždice v `MODULES` v `index.html` + odkaz
v `header.js`. Nerozděluj jeden modul do více souborů.

## Technický stack — NEMĚNIT
- **Žádný build:** čistý HTML + CSS + vanilla JavaScript (ES modules). Žádné npm,
  bundler, TypeScript ani framework (React/Vue…). Musí běžet na GitHub Pages
  bez jakékoli kompilace.
- **Hosting:** GitHub Pages, větev `main`, kořen repozitáře. Po sloučení do `main`
  se web sám vystaví do 1–2 minut.
- **Databáze:** Firebase Firestore, projekt `nakupni-pozadavky` (sdílený všemi moduly).
- **Přihlašování:** Firebase Authentication, e-mail + heslo.
- Firebase SDK se importuje z CDN v `<script type="module">` na začátku souboru.

### Výjimka: serverové funkce (`functions/`)
Web zůstává bez buildu. JEDINÁ výjimka je složka `functions/` (Node.js, npm) —
Cloud Functions pro e-mailové notifikace, GitHub Pages ji ignoruje.
- Nasazuje se z Robertova počítače: Node.js 24 (přenosný, `%USERPROFILE%\tools\
  node-v24.22.1-win-x64`, Node 26 s Firebase CLI přes proxy NEFUNGUJE) a
  `firebase deploy --only functions`. Firemní síť jde přes Zscaler — v terminálu
  nastavit `HTTPS_PROXY`/`HTTP_PROXY=http://185.46.212.88:10792`.
- Jde to i z počítače Dell (uživatel 1705, 10/2026): běžný Node 24.19 + `npm install -g firebase-tools`,
  spouští se `C:\Users\1705\AppData\Roaming\npm\firebase.cmd deploy --only functions` ze složky
  repozitáře. **Proxy nastavuj JEN ve firemní síti** — mimo ni spojení přes proxy vyprší
  a `firebase login --reauth` skončí „Failed to make request to auth.firebase.tools".
  Instalaci a přihlášení musí udělat uživatel ve svém terminálu (Claude běží izolovaně).
- Region `europe-west1` (databáze je `eur3`).
- E-maily odcházejí přes schránku na Seznamu (`smtp.seznam.cz:465`). Adresa a heslo
  jsou v Secret Manageru jako `SMTP_USER` a `SMTP_PASS` — NIKDY je nedávej do kódu.
- Firebase Extensions (Trigger Email) NEPOUŽÍVAT — Google je 31. 3. 2027 ruší.
- Každý odeslaný e-mail se zapíše do kolekce `mail_log` (jen server, klient ji nečte).

## Firebase config — NECHAT V KÓDU
`firebaseConfig` je přímo v každé stránce. To je správně a bezpečné — jde o
veřejné frontendové klíče. NEODSTRAŇUJ je, NEPŘESOUVEJ do .env, NEZAVÁDĚJ kvůli
nim build proces. Bezpečnost řeší pravidla Firestore, ne skrývání klíčů.

## Datový model (Firestore)
- kolekce `requests` — jeden dokument = jeden nákupní požadavek
- kolekce `opravy` — externí opravy
- kolekce `people`, `absences`, `shifts`, `rotations` — plánování směn.
  **Lidé v plánu se zadávají JEN ručně** (David, 10/2026) — kolekce `people`
  (`{name, pos, ext:true}`). NEJSOU propojení s účty (`users`) ani s jejich
  pozicemi; `users` slouží v plánování jen k právům přihlášeného. Nevracej
  propojení s pozicemi. Jména přidává kdo má v sekci „Zapisovat všechny"
  (tlačítko „👤 + Přidat jméno" nad kalendářem a „+ jméno" u úseku), kliknutím
  na jméno se upraví nebo odebere — odebrání smaže i jeho nepřítomnosti, směny
  a rotaci. Staré záznamy v `people` bez `ext:true` se ignorují.
  Právo „Zapisovat jen sebe" se v plánování chová jako „Jen číst" (`secPerm`).
  **Nové účty (od 10/2026) mají `planStrict:true`** (zakládá `index.html` `ensureUserDoc`
  i formulář v `nakup.html`): výchozí právo v sekci = Jen číst ve skupině podle pozice, jinde
  Skryté — zápis musí ručně povolit admin. Starší účty bez příznaku se řídí levelem jako dřív.
  Logika je ve `defaultPerm` (dovolenky.html) a `planDefault` (nastaveni.html) — drž je shodné.
  **Plánuje se přímo v kalendáři, bez formulářů s datumy** (David, 10/2026):
  1. klik do řádku ho jen označí (žlutě, `activeRow`/`rowWasActive`), teprve v označeném
  řádku tažením myší označíš dny / 2. klik na jméno otevře okno jména (na dotyku dvě ťuknutí, Shift+klik
  rozšíří), dole se objeví lišta (`selBarView`) s druhy nepřítomnosti, ½ dne
  dovolené, směnami sekce a „Vymazat".
  **Výběr jako v Excelu** (David, 11/2026): `sel={blocks:[{r1,r2,a,b}]}` — tažení označí obdélník
  (dny doprava i lidi dolů, pořadí řádků `rowOrder` z `calendarView`), **Ctrl+klik/tažení** přidá
  další blok (nemusí sousedit, Ctrl jde i bez předchozího označení řádku), Shift+klik rozšíří
  poslední blok. `selMap()` = lidé → dny, `selRuns()` = souvislé úseky po lidech; každá akce lišty
  (`applyAbsence`, `applyShift`, `saveDayNote`, `clearSelection`) projde všechny úseky. Řádek
  Rytmus v liště jen při výběru jednoho člověka, ½ dne dovolené jen u jedné buňky.
  **Mazání dnů rytmu** (11/2026): „Vymazat vybrané dny" na dny, kdy rytmus směnu má, uloží do
  `shifts` značku `shift:'OFF'` (`SHIFT_OFF`, `isOff`) — přebije rytmus jako ruční směna, ale znamená
  „žádná směna". Kalendář den šrafuje (`rotoff`), bonusy, přesčasy i náhled dne ji berou jako volno.
  „↩ Vrátit rytmus" (`restoreRhythm`) smaže jen tyhle značky ve výběru. Každé nové místo, které čte
  `shifts`, MUSÍ `isOff` ošetřit, jinak by z „OFF" udělalo směnu.
  Zápis nejdřív uvolní vybrané dny
  (`clearRange` — přesahující záznamy se rozdělí), pak uloží nový záznam. Směna
  přebije i nepřítomnost, nepřítomnost směnu jen překryje. Během tažení se
  nepřekresluje (`dragging`). Směnový rytmus na rok (rotace) jde nastavit v okně
  jména (od dneška) i v liště výběru (řádek Rytmus, od prvního označeného dne,
  `rotRowView`). **Do minulosti JDE** (David, 11/2026 — „potřebujeme měnit historii"), ale
  `assignRotation`/`clearRotation` se nejdřív zeptají (`confirmHistory`) a lišta ukáže oranžové
  varování: zpětná změna rytmu přepočítá uplynulé dny včetně bonusů a přesčasů. Od zvoleného dne
  dál platí nové nastavení i do budoucna.
  Tlačítko **„Vymazat plánování"** v okně jména (`clearPlanning`, David, 10/2026) smaže
  od zvoleného dne dál rytmus I ručně zadané směny; co bylo předtím, nepřítomnosti a poznámky
  zůstanou. Den se volí v oranžovém potvrzení (políčko „Vymazat od", `pdlg.clearFrom`, výchozí
  dnešek) — i zpětně (11/2026), pak okénko varuje, že se přepočítají bonusy a přesčasy.
  Nevracej horní formuláře.
  **Státní svátky se plánují jen ručně** (David, 10/2026): směnový rytmus na svátek
  nic nedosazuje (`rotCodeOn` místo `rotationCodeFor` v kalendáři, bonusech i náhledu
  dne); svátek bez ručního záznamu je celý fialový s „SV".
  **Výjimka: týmy H1–H4** (4směnný provoz 24/7) mají svátky jako standardní den — jejich rytmus
  jede přes svátek dál (`rotCodeOn` testuje plán `/^H\d$/`), na volný den rytmu je svátek „SV".
  **Řádky kalendáře jsou seskupené podle SMĚNY** (směnového rytmu platného dnes,
  `planOf` v `calendarView`), ne podle pozice; pořadí jako `ROT_GROUPS`, dole „Bez
  směnového rytmu". Pozice je šedě za jménem; uvnitř skupiny jsou lidé seřazení
  podle pozice (pořadí jako v `SECTIONS`), pak podle jména (`byPos`). Do sekcí (Engineering/Maintenance/
  Toolsetters) se lidé dál řadí podle pozice.
  **Výjimka: 3směnný provoz** (rytmy R→N→O, O→R→N, N→O→R a starší TS-*, `SHIFT3_PLANS`, David 11/2026)
  se neřadí podle rytmu, ale do skupin **Ranní / Odpolední / Noční** podle směny, která v TOMTO týdnu
  (po–ne) převažuje (`shift3Group`; ruční změny se počítají, OFF ne, při shodě rozhodne dnešek).
  Víkend tak zůstává ve skupině svého týdne. Každý den v 00:00:01 se stránka sama překreslí
  (`scheduleMidnight`) a skupiny se přepočítají.
  **Poznámka ke dni** (nezávislá na směně i nepřítomnosti): řádek Poznámka v liště
  + „💾 Uložit poznámku" (`saveDayNote`) → v dokumentu jména v `people` pole
  `notes:{'RRRR-MM-DD':'text'}`, prázdná poznámku smaže (`deleteField`). Den
  s poznámkou má v kalendáři oranžový roh, text je v bublině a v náhledu dne.
  Záložka **💰 Výpočet bonusů** (`mainTab='bonus'`, `bonusRows`): příplatky za
  měsíc z naplánovaných směn — **ručně zadaná** 12h směna (D12/O12/N12) +200 Kč
  (12h směny ze směnového rytmu NE — to je standard 12h lidí), směna v sobotu/neděli
  (den začátku, ruční i z rytmu) +1000 Kč, obojí se sčítá
  (`BONUS_12H`, `BONUS_WEEKEND`). Celodenní nepřítomnost směnu ruší, půl dne
  dovolené ne. Svátky příplatek nemají. Vidí JEN kdo má v sekci **Toolsetters** „Zapisovat všechny"
  (`canBonus`, i výchozí podle levelu); v záložce pak jsou všechny sekce, kde zapisuje všechny.
  Když admin v `nastaveni.html` u Toolsetters nově nastaví „Zapisovat všechny" (ručně i přes
  „⟲ výchozí"), musí to potvrdit v okně o přístupu k bonusům (`onPermChange`, `bonusConfirm`).
  Výjimka (`WEEKEND_EXEMPT`): noční **N** (8h) začínající v neděli ve 22:00 víkendový
  příplatek NEMÁ — nahrazuje páteční noční. Nedělní N12 ho má, ALE ruční směna
  zadaná na den, kdy má člověk podle rytmu tuhle výjimečnou nedělní N (např. ruční
  N12 místo ní), víkendový příplatek také nemá — jen 200 Kč za 12h.
  Naopak noční **z pátku na sobotu** víkendová JE (`WEEKEND_EXTRA`) — právě ji
  nedělní noční nahrazuje: 8h N vždy, 12h N12 jen ručně zadaná (směna navíc →
  200 + 1000 Kč). Páteční N12 z rytmu týmů H1–H4 víkendová není.
  **Týmy H1–H4 dostávají bonus JEN za směnu NAD rytmus** (David, 10/2026): ručně zadanou
  směnu na den, kdy mají podle rytmu volno (12h +200, sobota/neděle +1000). Směny z rytmu
  (i víkendové) a ruční výměna směny v den, kdy tým stejně pracuje, bonus nemají.
  **½ směny navíc** (Robert, 11/2026): tlačítko v řádku Směna (místo ruční Salaried), **jen v sekci Engineering**, značka `people.halfOt`
  **Homeoffice (HO)** (Robert, 11/2026): stejný mechanismus jako Školení (`present:true`), jen Engineering a Maintenance (`only:[…]`); pole rozdělené na směnu a „HO“, nic se nemění v příplatcích/přesčasech.
  **Hotline** (Robert, 12/2026): jen Maintenance — řádek „Hotline" v liště výběru (časy od/do povinné, textová pole vždy 24h přes `parseHot`, žádné AM/PM; půlnoc se zobrazuje a ukládá jako 24:00 (`hotFull`), nula se plete s O; i víkendy a svátky), `people.hotline` {datum:{od,do}} nezávisle na směně/nepřítomnosti (`applyHotline`, „Zrušit hotline", maže i „Vymazat vybrané dny"). Buňka NEpřekrývá směnu: směna/nepřítomnost zůstává nahoře, hotline je blok `.hl-box` ve spodní části (nápis „HOTLINE" + „od–do"; s minutami jen od a do pod sebou, aby se vešlo); výška řádku se NEmění. Do příplatků/přesčasů se nepočítá.
  **Noční před služební cestou** (Robert, 12/2026): noční (`NIGHT_CODES` N, N12; ruční i z rytmu) v den před začátkem „Služební cesta" nejde uložit z obou stran (`applyAbsence`, `applyShift`, `restoreRhythm`) — okno `tripView` s „Zrušit" / „Potvrdit i přesto" (`onOk` → `bypass`); při nastavení rytmu (`assignRotation`) se rytmus uloží a jen upozorní.
  **Hledání zaměstnance** (Robert, 11/2026): pole „🔍 Zaměstnanec…“ v liště kalendáře (`empQ`, `empMatch`) — fulltext přes jméno/pozici/e-mail bez diakritiky; filtruje řádky v plánu, při přepnutí sekce se maže.
  **Školení** (Robert, 11/2026): druh nepřítomnosti jen v sekci Toolsetters (`TYPES` položka s `only`, `present:true`; `typesFor(section)`, `isPresentAbs`). Člověk je v práci — směna, příplatky (`bonusRows`) i přesčasy se počítají dál; kalendář: pole rozdělené úhlopříčně — horní levá půlka = směna člověka (barva + značka), spodní pravá = fialové „Š“ (bez směny jen fialové Š).
  **🌴 sloupec vybrané dovolené** (Robert, 11/2026): v kalendáři za ⏱ sloupci (všechny sekce, na mobilu ne) — součet dnů typu „Dovolená“ v zobrazeném roce z `absenceMap` (½ dne = 0,5); `showVac`, `VACL`, `XC` (počet sloupců za jménem).
  {'RRRR-MM-DD':true} nezávislá na směně (`applyHalfOt`, opakovaný klik ruší, Vymazat ji smaže). VŽDY přesčas
  i bez rytmu: polovina směny dne (`halfOtHours`, bez směny 4 h); v kalendáři „½P“. Ruční nabídka směn
  je jednotná pro všechny sekce (`ALL_SHIFT_KEYS`).
  Záložka **⏱ Přesčasy** (`mainTab='ot'`, `overtimeRows`, David, 10/2026): za měsíc z RUČNĚ zadaných
  směn proti rytmu — ruční směna na den volna podle rytmu (`rotCodeOn` = nic, tedy i státní svátek
  kromě týmů H) = celá směna (`SHIFT_HOURS`: 8h směny 8, D12/O12/N12 12), ruční 12h místo 8h z rytmu
  = +4 h, výměna stejně dlouhé směny = 0, celodenní nepřítomnost směnu ruší. Lidé bez rytmu se
  nepočítají („bez směnového rytmu"). Vidí kdo má v sekci „Zapisovat všechny" (`otSections`),
  měsíc sdílí s bonusy (`bonusYear/bonusMonth`).
  Přepínač **Měsíc / Rok** (`otMode`, localStorage 'ot-mode'): v Roku `overtimeYearRows` sečte
  `overtimeRows` za 12 měsíců (řádek = sekce + jméno), sloupce po měsících + Rok celkem, export CSV taky.
  **Přesčasy i přímo v kalendáři**: za jménem dva přilepené sloupce „⏱ měsíc" (zobrazený měsíc,
  v Roku aktuální měsíc letošního roku) a „⏱ rok" (`showOt`, `personOvertime` — stejný výpočet
  jako záložka). Jen kdo v sekci zapisuje všechny, ne na mobilu. Rohová buňka a řádky skupin mají
  pak colspan 3 — při úpravách sloupců kalendáře na to pamatuj.
  **Červené „P" nad směnou** = ten den se počítá jako přesčas (`isOtDay` — stejná pravidla jako
  `personOvertime`; třída `ot`, `.otmark`). Vidí ho VŠICHNI (čísla přesčasů jen kdo zapisuje všechny). Když se mění
  pravidla přesčasů, uprav `isOtDay` i `personOvertime` stejně.
  Nad kalendářem je přepínač **Rok / Měsíc** (`calView`, pamatuje si ho prohlížeč
  v `localStorage` 'plan-view'). V měsíci se dny roztáhnou na šířku obrazovky
  a šipky posouvají po měsících (`calMonth`), v roce po letech.
- kolekce `users` — id dokumentu = uid uživatele; pole `name`, `level`, `role`,
  `positions`, `perms`, `modules` (přístup k modulům: none / read / write)
- dokument `meta/config` — účty, úseky, stroje, povinná pole, kurzy, čítače
  `seq` (nákup) a `seqOpr` (opravy)
- kolekce `downtimes` — jeden dokument = jeden prostoj ze Symesticu.
  Id dokumentu je `datum_linka_časZačátku`, takže opakovaný import nikdy nezaloží
  duplicitu. NEPŘEVÁDĚJ na `addDoc` s náhodným id.
- kolekce `dt_days` — denní souhrn prostojů (id = `RRRR-MM-DD`). Přehled a KPI čtou
  jen tyhle malé dokumenty, ne jednotlivé prostoje — jinak by aplikace prožrala
  bezplatný limit čtení ve Firestore. Souhrn se po importu vždy přepočítá z databáze.
- kolekce `dt_imports` — historie importů (kdo, kdy, jaký soubor, kolik řádků)
- **Pozor na prázdné názvy polí.** Firestore odmítne zápis dokumentu, který má
  pole s prázdným jménem („Document fields must not be empty"). Denní reporty
  (G463, Gclass) nemají směnu, takže v `aggregate()` je neznámá směna VŽDY `'?'`,
  nikdy `''`. Kdykoli skládáš klíč z dat, dej mu náhradní hodnotu.
- kolekce `scrap` a `sc_months` — zmetky v eurech proti tržbám (projekt × linka)
  a jejich měsíční souhrny
- kolekce `problems` a `actions` — problem solving (5× Proč, kořenová příčina,
  ověření účinnosti) a opatření k nim (corrective / preventive, owner, termín)
- kolekce `tasks` — akční plán managementu (tasky s posuny termínů a přílohami)
- dokument `meta/engcfg` — nastavení standardu řízení výkonu a čítače čísel
- kolekce `sfw` — nálezy ze shopfloor walku (jeden dokument = jeden nález)
- dokument `meta/sfwcfg` — jediné pole `seq`, čítač čísel nálezů
- kolekce `lama` — úkoly pro LAMA AGENCY (jeden dokument = jeden úkol)
- dokument `meta/lamacfg` — jediné pole `seq`, čítač čísel úkolů
- Úrovně uživatelů: `basic`, `warehouse`, `approver`, `wadmin`, `superadmin`,
  s můstkem na staré role (`zadavatel`, `skladnik`, `schvalovatel`, `admin`).
  Práva jsou v kódu a SOUČASNĚ vynucená bezpečnostními pravidly Firestore
  na serveru (soubor `firestore.rules`).

## Modul Nákupní požadavky (`nakup.html`) — import z nabídky
Tlačítko „+ Import požadavků" vedle „+ Nový požadavek" otevře okno, kde se nahraje
nabídka (Excel / CSV / PDF), z ní se rozepíšou položky do řádků a z každého řádku
vznikne jeden požadavek. Knihovny na čtení souborů (SheetJS, pdf.js) se stahují
z CDN až ve chvíli, kdy někdo nabídku opravdu nahraje.
- Nabídka se do úložiště nahraje JEDNOU do `nabidky/import_<čas>_<náhoda>/` a stejná
  metadata se připnou ke všem požadavkům z importu. Taková příloha má `shared:true`.
  Akce `del-file` u ní spočítá, kolik JINÝCH požadavků má přílohu se stejným `path`;
  z úložiště (`deleteObject`) se maže, až když na soubor nikdo jiný neodkazuje.
- Stejný mechanismus (`uploadShared(f,cat,prefix)`) používá **Správa požadavků**:
  vedle Order no. je pole `[data-mgdrop="po"]` (přetažení souboru i klik „📎 vložit“,
  příloha kategorie PO) a vedle Nabídky `[data-mgdrop="nabidka"]` (kategorie Nabídka);
  přetažení obsluhuje `bindMgrDnD()`. Vybraný soubor drží `mgrFiles`, při „Použít na vybrané“ se nahraje
  jednou do `nabidky/sprava_<čas>_<náhoda>/` a připojí se ke všem vybraným řádkům.
  U přílohy se pak v Přílohách ukazuje „🔗 sdíleno s N“.
- **Nahrané PO přepne stav na `odesláno` („PO odesláno“)** — ve Správě požadavků
  (jen když stav ve správě není vybraný ručně) i po jednom v záložce Přílohy (kategorie PO,
  jen uživatel s `P().edit`; zadavatel smí podle pravidel měnit jen `files`/`hist`).
  Jen dopředu: `poAdvance()` vynechá stavy odesláno, doručeno, zamítnuto.
- **Kontrola čísla nabídky z PO** (jen požadavky s novým rozložením, `isRecv2`):
  `poQuotes(file)` vyčte z textu PDF (pdf.js, `ireqPdfLines`) čísla za „Quotation“ /
  „Nabídka“. Prázdné pole NABÍDKA (`offerNo`) se doplní (jen s `P().edit`), vyplněné se
  porovná přes `offerMatches()` (bez lomítek/teček/mezer, 26/077 = 26077). Při neshodě
  dialog s volbami ANO / NE (`dlg.no` = popisek tlačítka zrušení); NE = nic se nenahraje,
  ve správě zůstane výběr i soubor. Číslo v PO nenalezeno (sken) a NABÍDKA vyplněná → dialog
  `poNoQuoteText` (zkontroluj ručně, ANO/NE); nenalezeno a NABÍDKA prázdná → `askText(poAskText)`
  (ruční opsání z PO, Uložit/Přeskočit; ve správě jednou pro dávku, doplní prázdná pole). Shoda jen stejné číslo nebo přípona revize
  („-2", „rev 1"), ne prefix. Vyčtená čísla se ukládají do `r.poQuotes` (smazání PO je vymaže).
  Pozdější změna NABÍDKA u požadavku s PO (`offerEditCheck` v `recv-save`/`save`, nahraná
  nabídka v `handleFiles`, jen pole Nabídka ve správě) → `offerVsPo` (`poQuotesOf`: uložené
  `poQuotes`, u starších se PO stáhne a přečte).
- **Číslo nabídky z nahrané nabídky**: `offerNoFromFile(file)` hledá v textu PDF a pak
  v názvu souboru „Nabídka č. / Quotation No. / Offer / Angebot Nr. …“. Přílohy (`handleFiles`,
  cat nabidka, `isRecv2`, `P().edit`, prázdné `offerNo`) → doplní; nenajde → `askText`
  (Uložit / Přeskočit). Správa: `mgrSetFile()` (přetažení i „vložit“) číslo hned zapíše do
  pole Nabídka (`mgr.offerNo`, jen když je prázdné), nenajde → stejný dialog.
  Přeskočit (nebo prázdné číslo) v tomhle dotazu = nabídka se nenahraje (`handleFiles` i `mgrSetFile`).
  Smazání poslední přílohy kategorie nabidka (`del-file`, `P().edit`) vymaže i `offerNo`.
- **Termín dodání po vložení PO**: `datumLock` (`modalView`) zamkne `e-datum` všem bez `P().edit`, jakmile je u požadavku příloha PO.
- **Hromadný termín dodání** (11/2026): ve Správě požadavků políčko „Termín dodání“ (`mgr.datum`, type=date) — `mgrApply` ho zapíše do `datum` (sloupec Dodání) všem vybraným řádkům, do historie „termín dodání …“.
- **Termín v řádku**: `.row-datum` ve sloupci Dodání (`P().edit`, otevřený požadavek s PO nebo stav `odesláno`), ukládá `saveRowDatum`.
- **Hlídání termínu dodání**: přechod na `odesláno` zapíše `poSentAt`; `poDateState` hlídá prázdné `datum` (sloupec Dodání) 3 pracovní dny (`addWorkdays`, CZ svátky). Filtr `grp=todate` = vše s prázdným termínem, `grp=nodate` = po lhůtě. Bez `poSentAt` (starší) se nehlídá.
- **Jen standardní PO**: `isStandardPo` (PDF s textem „Purchase Order“, PL + 6 číslic, „Supplier Code/Name“) hlídá kategorii po v `handleFiles` i `mgrSetFile`; sken neprojde.
- **Číslo PO → Order no.**: `poNumber(file)` (PL + 6 číslic z textu PDF, jinak z názvu souboru) a
  `poOrderPatch`: prázdné `orderNo` doplní, jiné vyplněné nepřepíše (zapíše do historie). `poOrderNo`
  si pamatuje číslo z PO; smazání posledního PO vymaže `orderNo`, jen když se pořád shoduje.
- **E-mail s PO dodavateli**: po nahrání PO (`handleFiles`, `mgrApply`, `createRequest`) `poMailDraft` stáhne
  koncept `.eml` (X-Unsent: 1) s přiloženým PO; mailto přílohy neumí. Příjemce = `supplierEmail` (ruční pole „E-mail pro zasílání PL“ v boxu Dodavatel). Prázdné se při nahrání PO doplní přes
  `knownSupEmail` (jen číslo dodavatele vyčtené z PDF, název se nepoužívá; nejnovější `supplierEmailAt`) a zapamatuje v `poEmail`; smazání PO maže jen tento automatický.
- Smazání posledního PO u stavu `odesláno` nebo `ve schvalování` vrátí stav na `schváleno` (`del-file`, `P().edit`).
- **Číslo nabídky z PO a smazání PO**: co PO doplnilo do `offerNo`, je v `poOffer` (u starších podle
  historie „vyčteno z PO“); smazání posledního PO ho vymaže, ručně změněné číslo zůstane.
- **Objednávka QAD z PO**: `poQadFromName` (10 číslic z názvu souboru PO, přednost 51…) a `poQadPatch`:
  stejná pravidla jako Order no., paměť v `poQad`, jen požadavky `isRecv2`.
- **Dodavatel z PO**: `poSupplier(file)` (Supplier Name / Supplier Code / Credit Terms, text přes
  `poText` s cache) → `poSupPatch(r,s)`: `supplierNo` a `supplierDue` („30 dní“) vždy podle PO,
  `dodavatel` jen když `!supConfirmed` (pak potvrdí); přezdívka jen při společném slově.
  Volá se v `handleFiles` (cat po, `P().edit`) i v `mgrApply`. Co z PO zapsal, si pamatuje v `poSup`
  ({no,due,name,prev}). Smazání posledního PO (`del-file`) vymaže hodnoty, které se pořád shodují
  s `poSup` (jméno vrátí na `prev`); bez `poSup` (starší požadavky) vymaže číslo, splatnost i jméno.
- Políčka řádků importu mají `data-ir="klíč|pole"` (ne `data-a`), aby se okno
  nepřekreslovalo při každém stisku klávesy a nevyskakoval kurzor z políčka.
- Každý požadavek z importu vzniká ve stavu `nový`, stejně jako přes „+ Nový požadavek".

## Modul Engineering (`engineering.html`)
Prostoje na linkách, KPI a import týdenního reportu z interního systému Symestic.
- Report (Downtimes) má sloupce `Segment`, `Reason`, `Start time`, `End time`,
  `Duration`, `Net duration`, `Comment`. Poznají se podle názvu, na pořadí nezáleží.
  Umí se načíst `.xlsx` i `.csv`.
- **Druhý formát: report z G463** (soubor yftool). Pozná se sám podle záložek
  `Line - <linka>` (`g463Sheets`), čte ho `g463Parse`. Struktura záložky: název
  linky v `[1][7]`, sloupce dnů za buňkou `MTD` v jedenáctém sloupci, tabulka
  prostojů začíná řádkem s `Kód`. Bere se jen `[min]`, řádky `[Ks]` jsou rework,
  ne prostoj. Kategorie se mapují přes `G463_CATS`, `TPO PREPRODUCTION DP` patří
  pod proces G463.
  Report nedává jednotlivé prostoje, jen součet minut za den a důvod — vzniká
  proto jeden záznam na den, linku a důvod, s příznakem `daily:true` (v tabulkách
  se místo času ukáže „celý den"). Id je `datum_linka_kód`, takže opakovaný import
  nic nezdvojí. Počet přestaveb se bere z řádku „CO – Počet změn" do pole `coN`,
  jinak by changeover KPI počítalo jednu přestavbu za den.
- **Třetí formát: Reporty.xlsm — denní report Gclassu.** Jedna záložka = jedna
  linka, sloupce `Datum`, `Plán (ks)`, `Vyrobeno (ks)`, `Prostoje celkem (min)`,
  `Detail prostojů`. Pozná se sám podle hlavičky (`rptSheets`), čte ho `rptParse`.
  - Z KAŽDÉ položky „- popis (20 min)" vznikne jeden prostoj na celý den
    (`daily:true`, `src:'rpt'`). Položka s „(0 min)" se nezapisuje.
  - **Kód stroje se vytáhne z poznámky do pole `machine`** (`RPT_MACH`:
    PERS01, COAT01, PRESS…, STA…, OP…). Bez toho by nešlo sledovat prostoje
    po strojích — linka zůstává v `seg`, stroj je samostatný rozměr.
  - Součet položek se porovná se sloupcem „Prostoje celkem (min)"; nesoulad
    se vypíše v kroku Kontrola. Id je `datum_linka_stroj+popis`, takže
    opakovaný import nic nezdvojí.
- **Odkud záznam je.** Pole `src`: `g463` (Excel z G463), `rpt` (Reporty.xlsm),
  `foto` (fotkový import). Prostoje ze Symesticu `src` NEMAJÍ — prázdná hodnota
  se čte jako `symestic` (`srcOf`). Je vidět ve sloupci Zdroj v Prostojích,
  jde podle něj filtrovat a uklízet.
- **Úklid prostojů** (`imp.kind==='clean'`, dlaždice 🧹 v Importu, jen správce).
  Maže OSTRÁ data, proto: nejdřív se hledá podle filtru (období, proces, linka,
  zdroj, jen nezařazené), v kroku 2 se ukážou počty, minuty a rozpad po linkách
  i zdrojích, a tlačítko se odemkne teprve po opsání slova **SMAZAT**.
  Po smazání se denní souhrny přepočítají z toho, co zbylo; den, který zůstal
  bez záznamů, se smaže celý — jinak by v KPI svítila stará čísla.
  **Nikdy nemaž bez náhledu a bez potvrzení.**
- **Prostoje po strojích.** `machine` se ukládá do denního souhrnu dvakrát:
  `segs[x].m` (po lince) a `machines` (za celý závod). Na to se dívá panel
  **„Prostoje po strojích"** v KPI, filtr **Stroj** a sloupec Stroj v Prostojích
  a v obou exportech CSV. Při přepnutí na „jen technické" se panel schová —
  denní souhrn nemá rozpad strojů po skupinách důvodů, stejně jako u směn.
- **Třetí formát: denní report výroby z Gclassu jako OBRÁZEK.** Chodí vyfocený,
  ne jako Excel. Volba „📷 Denní report z fotky" v Importu (`imp.kind==='photo'`).
  - Čtečka textu (Tesseract) se stahuje z CDN až při použití, stejně jako SheetJS.
    Je to POUZE PŘEDVYPLNĚNÍ — na vyfocené tabulce spolehlivě nepozná, ke které
    lince prostoj patří. Výsledek se proto vždy ukazuje ke kontrole vedle fotky
    a zapisuje se až po potvrzení. **Nikdy z toho nedělej automatický import.**
  - Když se čtečka nestáhne nebo nic nenajde, mřížka se otevře prázdná a vyplní
    se ručně. Import musí fungovat i bez čtečky — nerozbíjej to.
  - `photoParse` hledá „… ze dne DD.MM.RRRR" → datum, název linky na řádku
    a položky „- popis (N min)". Součet „Prostoje (min)" slouží jako kontrola:
    když se nerovná součtu položek, napíše se to nad mřížku.
  - Linka se páruje na linku, která už v datech je (`photoLine`, porovnání bez
    mezer a diakritiky) — jinak by vznikla druhá linka s jiným názvem a KPI by
    se rozdvojilo. „Prefix LHEOL" tak trefí „Prefix LH EOL".
  - Skupina důvodu se hádá z českého textu (`PHOTO_GROUPS` — sdílené s importem
    Reporty.xlsm) a jde přepnout rozbalovátkem. Pravidla se berou SHORA DOLŮ:
    „čekání na seřizovače" musí být dřív než obecné „seřiz", jinak by z čekání
    na člověka byla přestavba. Nové formulace přidávej do toho seznamu. Příznak přestavby (`photoIsCo`) se předškrtne jen u
    jednoznačných případů (changeover, výměna nástroje/formy/typu) — obyčejná
    „výměna teflonu" je oprava a nafoukla by changeover KPI.
  - Zapisuje se do `downtimes` s `src:'foto'`, `daily:true` a pevným id
    `datum_linka_popis`, takže opakované nahrání téže fotky nic nezdvojí.
    Fotka se uloží do `dt/<časRazítko>/` a zůstane u záznamů jako doklad.
- Knihovna na čtení Excelu (SheetJS) se stahuje z CDN, až když někdo opravdu
  importuje. Když se nestáhne, aplikace nabídne CSV, které umí přečíst sama.
- Časy z Excelu se počítají v UTC (`fromSerial`), aby se prostoj neposunul
  o hodinu podle nastavení počítače. Nepřepisuj na `new Date(...)` s místním časem.
- **Kdo do modulu smí (od 11/2026 se to nastavuje i ručně):** výchozí stav
  je, že zapisují správci podle e-mailu (`OWNERS`) a lidé s pozicí procesního
  inženýra nebo PE koordinátora (`ENG_POSITIONS`). **Ruční nastavení
  `users.modules.engineering` (Skryté / Jen číst / Zapisovat) má VŽDY přednost** —
  v Nastavení je na to sloupec „Engineering (prostoje a KPI)". Tak se přístup dá
  dát komukoli dalšímu, nebo naopak PE odebrat.
  `engAccess()` vrací `none` / `read` / `write`, `canEnter()` pustí dovnitř,
  `canEdit()` povoluje zápis. Při „jen čtení" se schovají všechna zakládací
  a ukládací tlačítka a navíc je v `act()` seznam `WRITE_ACTIONS`, který zápis
  zastaví, i kdyby se tlačítko objevilo oklikou.
  **Tahle logika je na pěti místech a musí zůstat shodná:** `engineering.html`,
  `index.html`, `header.js`, `nastaveni.html` a `firestore.rules` (`isEngineer()`).
- **Kdo do modulu smí (původní znění):** správci podle e-mailu (`OWNERS`) a lidé s pozicí
  procesního inženýra nebo PE koordinátora (`ENG_POSITIONS` = IMM PE, SLUSH PE,
  FOAM PE, ASSY PE, GB/DP PE, PE coordinator). Pozice nastavuje David v Nastavení.
  **Tentýž seznam je na čtyřech místech a musí zůstat shodný:** `engineering.html`
  (`ENG_POSITIONS`), `header.js` (odkaz v menu), `index.html` (dlaždice na portálu)
  a `firestore.rules` (`isEngineer()`). Když ho měníš, uprav ho všude.
- Inženýři a koordinátoři smí zakládat a upravovat problem solving, opatření
  a tasky, zvýšit čítače v `meta/engcfg` a tenhle dokument i poprvé založit
  (bez toho by nezaložili nic, dokud správce neuloží nastavení standardu).
  Smí taky **nahrát report prostojů ze Symesticu** (`canImportDt()` = kdokoli,
  kdo do modulu smí). Import je idempotentní, opakované nahrání nic nezdvojí. **Nesmí importovat, měnit nastavení
  standardu ani mazat** — to zůstává správci (`canImport()` = role `admin`).
  Import **scrapu** zůstává správci (`canImport()` = role `admin`) a volba Scrap
  se ostatním v okně importu vůbec nenabídne.
  Stejně to vynucují pravidla Firestore (`canEng()`).
- KPI: prostoje po linkách, changeover time, podíl nezařazených prostojů.
  Scrap a cycle time čekají na odpovídající report ze Symesticu — dlaždice pro ně
  v přehledu už jsou a hlásí, že data zatím nejsou.
- **Záložka Scrap je jen odkaz ven** na samostatnou aplikaci Quality loss report,
  kterou dělá vedení kvality (`SCRAP_URL` v `engineering.html`). Vnitřní přehled
  scrapu (`scrapView`, kolekce `scrap` a `sc_months`) v kódu zůstává, ale z lišty
  se na něj nejde dostat. Nepřepisuj záložku zpátky na `data-a="tab"`.

### Procesy (hlavní stránka a KPI)
Závod je rozdělený na šest procesů (`PROCESSES`): **IMM, Slush, Foaming/Scoring,
Assembly IP, Glovebox/Decopart, G463**.
- Linka ze Symesticu se k procesu přiřadí podle názvu (`PROC_MATCH`, testuje se
  v pořadí od nejkonkrétnějšího — Assembly je nejširší, proto poslední;
  linka `PREFIX` patří pod G463). Ruční
  přiřazení jde uložit do `meta/engcfg.procLines = {IMM:['IMM-007',…]}` a má přednost.
  Co se nikam netrefí, spadne do `OTHER` a je vidět na hlavní stránce v žlutém
  proužku „Nezařazené linky".
- Nad dlaždicemi je přepínač období (`tileWk`): **Celý měsíc** nebo jeden
  z posledních 8 týdnů. Všechna čísla v dlaždici (prostoje, počet událostí,
  přestavby, výkon, nejhorší linka, největší důvod) se počítají za vybrané
  období, srovnání je proti předchozímu měsíci/týdnu a v malém grafu se vybraný
  týden zvýrazní. Výběr týdne posune i tabulku výkonu linek pod dlaždicemi.
- Hlavní stránka začíná **velkými dlaždicemi procesů** (`procTiles`): prostoje za
  vybrané období, minulý týden s porovnáním, počet přestaveb s průměrným
  časem, malý sloupcový graf prostojů za posledních 8 týdnů (`sparkWeeks`), výkon,
  otevřené problem solvingy a úkoly, nejhorší linka, největší důvod a linka
  s nejvíc přestavbami. Klik na dlaždici přepne na KPI toho procesu (`proc-kpi`).
- KPI má **podzáložky procesů** (`dashSubtabs`, stav `dashProc`). `totals(proc)`
  a `trend(proc)` filtrují na linky procesu.
- Aby to šlo filtrovat, ukládá import do `dt_days` rozpad **i po lince**:
  u každé linky pole `g` (skupiny důvodů), `r` (konkrétní důvody), `sh` (směny)
  a `co` (přestavby — počet a čas, z toho se počítá changeover na dlaždici). Starší importy to nemají — KPI na to upozorní proužkem
  a stačí report nahrát znovu. Nezmenšuj to zpátky na souhrn přes celý závod.

### Přepínač „Všechny prostoje / Jen technické"
Lišta `scopeBar()` nad KPI i nad Prostoji, stav drží `scope` ('all' / 'tech').
Je SPOLEČNÁ pro obě záložky schválně — ať člověk nekouká na dvě různá čísla
podle toho, kde zrovna je.
- Technické = `TECH_GROUPS` = **Porucha stroje, Technický prostoj, Přestavba
  a seřízení**. Patří sem poruchy strojů i robotů. Záměrně sem NEPATŘÍ
  Materiál a logistika, Organizace výroby, Lidé a přestávky, Kvalita a Nezařazeno
  — to jsou výrobní, ne technické problémy. Seznam se mění na jednom místě
  (`TECH_GROUPS`), obě obrazovky se přepnou samy.
- `totals(proc, only)` a `trend(proc, only)` berou seznam skupin. Když je zadaný,
  počítají VŽDY z rozpadu po lince (`segs[x].g` a `.r` v denním souhrnu) — jinak
  by nešlo logistiku odfiltrovat. Skupina konkrétního důvodu se dopočítá z jeho
  názvu přes `engGroup()`, v souhrnu u něj uložená není.
- **Graf „Podle směny" se při filtru neukáže.** Denní souhrn nemá rozpad směn
  po skupinách důvodů, takže by to byl odhad. Místo grafu je hláška s odkazem,
  kde si to jde vyfiltrovat přesně. NEDOPLŇUJ tam dopočítaný odhad.
- Tabulka prostojů filtruje přes `isTech(e)` nad jednotlivými záznamy, takže
  souhrn v KPI a součet v tabulce sedí.

### Záložka Přestavby (`co`)
Jak dlouho trvá přehodit linku na další výrobu, po procesech.
- Podzáložky procesů stejné jako v KPI (`coProc`), období se bere z horní lišty.
- Čísla se počítají z denních souhrnů (`segs[x].co`), ne z jednotlivých prostojů —
  ty jsou omezené na posledních 1 200 záznamů. `co.cnt` drží SKUTEČNÝ počet
  přestaveb (G463 report ho nese v `coN`), ne počet řádků.
- Karty: průměr na přestavbu, počet přestaveb, celkem na přestavbách, nejdelší.
- Grafy: průměrná délka přestavby po linkách (v minutách — `bars` umí vlastní
  popisek hodnoty přes pole `vl`), celkový čas po linkách (dá se prokliknout
  do Prostojů) a vývoj po dnech (`coTrend`).
- Dole seznam jednotlivých přestaveb od nejdelší, z kolekce `downtimes`
  (`e.co === true`). U G463 jde o denní součet (`daily`), proto tam místo času
  svítí „celý den" a počet přestaveb je v `coN`.
- Proklik do Prostojů si pamatuje, odkud přišel (`drillTab`), a tlačítko
  „← Zpět" vrátí na Přestavby i se správnou podzáložkou.

### Proklik z KPI do prostojů
Řádek v grafu, který má v položce pole `drill` (`'seg:IMM-007'`, `'group:…'`,
`'reason:…'`, `'shift:R'`), se vykreslí jako tlačítko. Kliknutí (`kpi-drill`)
přepne na záložku **Prostoje**, nastaví odpovídající filtr a zachová vybrané
období i proces. Nad tabulkou je pak lišta se štítky a tlačítkem **Zpět na KPI**.
Tabulka prostojů má kvůli tomu filtry i na proces (`f.proc`) a konkrétní důvod
(`f.reason`) — export CSV je respektuje taky.

### Načítání prostojů — NEZAVÁDĚJ zpátky jeden limit
`loadEvents()` stránkuje kolekci `downtimes` kurzorem (`startAfter`) po dávkách
1 000, dokud nedojdou data za vybrané období. Dřív se bral jediný balík
`limit(1200)` seřazený od nejnovějšího — a protože se ořízl odspodu, STARŠÍ DNY
z výpisu i ze všech filtrů prostě zmizely, aniž by to bylo poznat. Nevracej to.
- `EV_MAX` (20 000) je jen pojistka proti omylem vybranému obřímu období, aby
  se nevyčerpal bezplatný limit čtení. Když se na něj narazí, `evMore` je true
  a nad tabulkou se o tom píše.
- KPI a Přehled čtou dál jen denní souhrny `dt_days`, ne jednotlivé prostoje.
- `missingDays()` porovná dny, které mají denní souhrn, se dny ve výpisu.
  Když něco chybí, tabulka to vypíše — ať je rozdíl mezi „ten den se nic
  nestalo" a „nenačetlo se" vidět na první pohled.
- Tabulka ukazuje `evShow` řádků (začíná na 300) a v patičce jsou tlačítka
  „Zobrazit dalších 300" a „Zobrazit všech N". Při změně filtru, období nebo
  prokliku se počítadlo vrací na 300. Dřív tam byl pevný strop 300 bez možnosti
  dál — což vypadalo stejně jako chybějící data.

### Řazení tabulky prostojů
Sloupce v záložce Prostoje jsou klikací (`EV_COLS`, stav `evSort`). První klik
na nový sloupec řadí u čísel a datumů od největšího, u textu od A; další klik
pořadí otočí. Filtrování i řazení dělá jediná funkce `visibleEvents()`, kterou
používá tabulka i export CSV — nerozděluj to zpátky.

### Generovat pareto (záložka `par`)
Samostatná stránka, která počítá **z jednotlivých prostojů** (kolekce `downtimes`),
ne z denních souhrnů — jen tam jsou poznámky. Nastavuje se linkami (vyskakovací
okno se zaškrtávátky po procesech), obdobím (`PAR_PERIODS` + vlastní od–do),
typy prostojů (`PAR_GROUPS`) a rozpadem (`PAR_DIMS`).
- Čte se max. 6 000 prostojů na jeden dotaz, při přetečení stránka upozorní.
- **Shluky podle poznámek** (`clusterComments`) jsou to hlavní: poznámka se zbaví
  diakritiky a interpunkce, slova se zkrátí na 6znakový kmen (metalbolty /
  metalboltu / metalbolt → `metalb`) a hledají se slova i dvojice slov, které se
  opakují. Dvojice mají váhu ×1,35, protože popisují problém líp. Každý prostoj
  padne k nejsilnějšímu výrazu, který obsahuje; shluk musí mít aspoň dva výskyty,
  zbytek jde do „Ostatní" a „Bez poznámky". Nepřepisuj to na přesnou shodu textu,
  lidi píšou poznámky volně.
- Graf `paretoChart()` je sloupce + kumulativní křivka s hranicí 80 %. Klik na
  sloupec i na řádek tabulky otevře **okno** (`parDetailModal`) s jednotlivými
  prostoji od nejdelšího po nejkratší, i s poznámkami a s exportem jen té jedné
  položky. Nevracej se k vypisování detailu do panelu pod grafem.

### Období v KPI a Prostojích
Volby jsou v `RANGES`: 7 / 14 / 30 dní, **Tento měsíc** a **Minulý měsíc**.
Stav `range` je řetězec (`'7'`, `'14'`, `'30'`, `'m0'`, `'m1'`), ne číslo.
Meze počítá `rangeBounds()` — u měsíců vrací i horní mez `to`, takže se dotaz
skládá se dvěma `where` (`>=` i `<=`). Když přidáváš další období, uprav
`RANGES` i `rangeBounds()`, nic jiného na to nesahá.

### Menu záložek
Záložky modulu jsou velká výrazná tlačítka (`.tab`), aktivní je tyrkysová.
Pořadí a názvy: **Hlavní stránka** (`mgmt`), **Problem solving** (`ps`),
**Akční plán** (`tasks`), **KPI** (`dash`), **Prostoje** (`list`),
Modul se otevírá na hlavní stránce (`engTab='mgmt'`), ne na KPI.
**Scrap ↗** (odkaz ven) a úplně vpravo, mimo menu, tmavomodrý **Import**
(`.tab-imp`, vidí ho jen správce). Klíče záložek v kódu (`engTab`) zůstaly
původní — přejmenoval se jen popisek.

### Pravidla úložiště (Storage)
Soubor `storage.rules` v repozitáři je jen kopie pro přehled — publikuje se RUČNĚ
v konzoli Firebase → **Storage → Rules**, což je jiné místo než pravidla Firestore.
**Když se pravidla změní, VYPIŠ JE DAVIDOVI ROVNOU DO CHATU jako text v bloku
ke zkopírování** — ne jako přílohu ke stažení. Chce je hodit do konzole jedním
Ctrl+C / Ctrl+V. Platí pro `firestore.rules` i `storage.rules`.
Cesty: `nabidky/{requestId}/…` (nákup), `tasky/{taskId}/…` (akční plán),
`ps/{psId}/…` (problem solving), `sfw/{findingId}/…` (shopfloor walk),
`lama/{taskId}/…` (úkoly pro LAMA AGENCY),
`dt/{importId}/…` (vyfocené denní reporty Gclassu). Když přidáš novou cestu, uprav soubor a napiš
Davidovi, ať ji publikuje.

## Modul Shopfloor walk (`shopfloor.html`)
Akční plán na to, co se najde při obchůzce výroby s plant manažerem.
Zapisuje se na telefonu přímo v provozu, čte se na počítači.

### Kdo tam smí
- **Výchozí stav:** správci podle e-mailu (`OWNERS`) a lidé s pozicí
  **PE coordinator** smí zapisovat. Ostatní modul vůbec nevidí — ani dlaždici,
  ani odkaz v menu.
- **Ruční nastavení má VŽDY přednost.** David přidá kohokoli dalšího
  v `nastaveni.html` → uživatel → Přístup k modulům → **Shopfloor walk**
  (Skryté / Jen číst / Zapisovat). Stejnou cestou jde přístup i koordinátorovi
  odebrat (Skryté).
- **„Jen číst"** znamená: nálezy vidí, ale nemá tlačítko na založení, políčka
  v okně jsou zamčená a v patičce zůstane jen Zavřít.
- **Mazat** smí jen správce (role `admin` nebo e-mail v `OWNERS`).
- **Tahle logika je na pěti místech a musí zůstat shodná:** `shopfloor.html`
  (`sfwAccess`), `index.html` (dlaždice), `header.js` (`shopfloorLink`),
  `nastaveni.html` (`sfwDefault` + `MODULES_LIST`) a `firestore.rules`
  (`sfwAccess()`). Když ji měníš, uprav ji všude.
- Na rozdíl od prostojů **nálezy NEvidí každý přihlášený** — je to zápisník
  z obchůzky vedení. Pravidla to hlídají i na serveru (`canSfwRead()`).

### Dvě záložky
- **🚶 Obchůzka** — pro telefon: velké oranžové tlačítko „Nový nález", pod ním
  karty nálezů s náhledem fotky. Filtr Dnes / 7 dní / 30 dní / Vše.
- **📋 Akční plán** — pro počítač: tabulka ve stejném formátu jako akční plán
  v Engineeringu (bílé vyplňuje uživatel, žluté jsou posuny, šedé se dopočítá),
  filtry, export CSV.
- Modul se sám otevře na té správné: pod 760 px na Obchůzce, jinak na Akčním plánu.
  Nepřepisuj na pevnou záložku.

### Formát nálezu
Číslo, datum obchůzky, oblast (`AREAS`), konkrétní místo, **co jsme našli**,
**co se s tím udělá**, owner (víc lidí, jména z kolekce `users`), termín, stav
(OPEN / IN PROGRESS / DONE / CANCELLED), fotky, poznámka.
- Číslo je PROSTÉ pořadové číslo z čítače `meta/sfwcfg.seq`, generuje se
  TRANSAKCÍ — jinak by dva lidi na obchůzce naráz dostali stejné.
- **Platný termín, počet posunů a „po termínu" se NIKDY neukládají**, počítají se
  z `dueOrig` a pole `moves`. Stejně jako v Engineeringu.
- Posun termínu jde uložit jen s důvodem; každý posun má datum, důvod, kdo a kdy.
- Řazení v plánu: po termínu nahoru, hotové dospod.

### Fotky
Pole `files`, v úložišti pod `sfw/{idNálezu}/…`, limit 5 MB na soubor.
- Tlačítko **„📷 Vyfotit"** je `<input capture="environment" multiple>` —
  na telefonu otevře rovnou fotoaparát. Vedle je „🖼️ Vybrat z galerie".
- Fotka se PŘED nahráním zmenší v prohlížeči (`shrink`, delší hrana 1600 px,
  JPEG 0.72). Nepřeváděj na nahrávání originálu.
- U nového nálezu se fotky drží ve frontě (`pending`) a nahrají se až po uložení,
  když je známé id dokumentu.

## Modul Úkoly pro LAMA AGENCY (`lama.html`)
Úkoly, které firma zadává externí agentuře LAMA AGENCY. Jejich teamleader má
v minimu vlastní účet a sám zapisuje stav a vyjádření.
- **Kdo tam smí:** bez ručního nastavení jen správci podle e-mailu (`OWNERS`),
  ostatní modul nevidí. Komukoli dalšímu (teamleaderovi agentury) David nastaví
  přístup v `nastaveni.html` → uživatel → Přístup k modulům → **Úkoly pro LAMA
  AGENCY** (Skryté / Jen číst / Zapisovat). Ruční nastavení má vždy přednost.
  Mazat smí jen správce.
- **Tahle logika je na pěti místech a musí zůstat shodná:** `lama.html`
  (`lamaAccess`), `index.html` (dlaždice, `lamaAccess`), `header.js` (`lamaLink`),
  `nastaveni.html` (`resolveModule` + `MODULES_LIST`) a `firestore.rules`
  (`lamaAccess()`).
- Pole úkolu: číslo (`no`, prosté pořadové z `meta/lamacfg.seq`, TRANSAKCÍ),
  zadáno (`createdOn`), zadal (`createdBy`), úkol (`task`), oblast / linka
  (`area`, výběr z `AREAS` nebo volný text), termín (`due`), stav (`status`:
  nový / v řešení / hotovo), priorita (`priority`: kritická / vysoká / běžná /
  nízká jako v Nákupu, výchozí běžná, starší úkoly bez ní = běžná; řadí se podle
  ní hned za „po termínu"), poznámka / vyjádření agentury (`note`), hotovo dne
  (`closedOn`, nastaví se samo při přepnutí na hotovo), přílohy (`files`, úložiště
  `lama/{idÚkolu}/…`, limit 5 MB, fotky se před nahráním zmenší jako jinde).
- **Záložky** (`LISTS`, pole `list`): Úkoly pro LAMA AGENCY (`agency`, i starší
  úkoly bez pole), Facility meeting (`facility`), Interní LAMA (`internal`),
  Požadavky na správce (`admin`). Všechny mají stejnou tabulku a pole, přístup
  je společný pro celý modul. Čísla jdou z jednoho čítače `meta/lamacfg.seq`
  přes všechny záložky — pravidla Firestore dovolí měnit jen `seq`, nezakládej
  čítač po záložkách bez úpravy pravidel.
  Úkol jde **přesunout do jiné záložky** přetažením řádku myší na záložku nahoře
  (`moveTask`, HTML5 drag & drop, jen kdo smí zapisovat) nebo polem Záložka v okně
  úkolu (`lm-list`, pro telefon); do historie se zapíše „přesunuto: A → B".
- **E-mailové notifikace** (David, 10/2026): správce v okně **✉️ Notifikace**
  nastaví pro každou záložku adresy a co se posílá → `meta/lamacfg.notify =
  {agency:{to, newTask, remind, overdue}, …}`. Posílá `functions/index.js`:
  `lamaNewTask` (nový úkol hned), `lamaDone` (přechod na „hotovo" hned, i s tím,
  kdo dokončení zaklikl — pole `closedBy`, ukládá ho lama.html při uzavření
  a maže při znovuotevření) a `lamaDaily` (v 7:00 Praha jeden e-mail na
  záložku: „Blíží se termín" po uplynutí 1/3 a 2/3 doby od `createdOn` do `due`
  — každá připomínka jednou, server ji značí do pole `remind:{t1,t2}` — a „Po
  termínu"). `LISTS` ve funkcích musí odpovídat `LISTS` v lama.html.
- **Okénka nahoře (Nové / V řešení / Po termínu / Hotovo) jsou filtr stavu**
  (`CARDS`, `f.card`): klik zobrazí jen ty úkoly, druhý klik filtr zruší, Hotovo
  ukáže hotové i při „skrýt hotové". Rozbalovátko „Všechny stavy" je zrušené —
  nevracej ho. Páté okénko **Zobrazit vše** zruší všechny filtry (okénko, oblast,
  priorita, hledání) a ukáže i hotové (`allShown`).
- **Řádky tabulky jako v Nákupu**: pod myší světle fialový, 1. klik řádek označí
  (`pickedTask`, sytější fialová), 2. klik otevře detail, klik mimo tabulku označení
  zruší; tlačítko Otevřít otevírá hned.
- **Řazení tabulky** kliknutím na záhlaví (`COLS`, stav `sortBy`): 1. klik podle
  `first` (termín od nejbližšího, priorita od kritické, data a číslo od nejnovějšího,
  text A–Z), 2. klik obráceně, 3. klik zpět na výchozí řazení v `visible()`.
- **Změna termínu** se zapisuje do historie úkolu zvlášť: „změna termínu: 26. 10. 2026
  → 2. 11. 2026 (o 7 dní později)" (`dueChangeNote`). Řádky se značkou `DUE_MARK`
  svítí v historii červeně. Ostatní změny dál jako „upraveno".
- „Po termínu" se neukládá, počítá se z `due`. Úkoly po termínu svítí červeně
  a řadí se nahoru, hotové jsou zelené a dospod.

## Řízení výkonu linek (záložka Hlavní stránka v modulu Engineering)
Standard vyžádaný vedením: týdenní výkon linky pod prahem (výchozí 90 %) povinně
spouští problem solving na úrovni Process Engineera.
- Výkon = (plánovaný čas − prostoje) ÷ plánovaný čas. Plánovaný čas je
  `plannedHoursPerDay` × počet dní, ze kterých máme data — proto neúplný týden
  povinnou analýzu automaticky nespouští (`w.dayCount >= 5`).
- Nastavení standardu je v dokumentu `meta/engcfg` (práh, opakování, eskalace,
  ověření účinnosti, ownery, stroje, vyloučené skupiny důvodů). Tam jsou i čítače
  `seqPs`, `seqAct` a `seqTask` — generují se TRANSAKCÍ.
  **Edituje se v `nastaveni.html`** (dlaždice Nastavení na hlavní stránce),
  ne v Engineeringu. V Řízení je jen přehled hodnot a odkaz. Když přidáš další
  položku nastavení, přidej ji do `nastaveni.html`.
- **Process Engineers a Coordinatoři se NEVYPISUJÍ ručně.** Odvozují se z pozic
  uživatelů (`users.positions`), které David nastavuje v `nastaveni.html`:
  pozice obsahující „PE" (IMM PE, ASSY PE, PE coordinator…) → nabídne se jako
  owner technické analýzy, pozice přesně „PE coordinator" → owner follow-upu
  (MAINTENANCE coordinator ani Change coordinator se do follow-upu NEPOČÍTAJÍ).
  Dělají to `engEngineers()` a `engCoordinators()` v `engineering.html`.
  Nezaváděj zpátky textová políčka na jména do nastavení.
- **Zjednodušený formulář** (David, 09/2026). Okno problem solvingu má přesně tyhle
  části a nic víc: prostoj v minutách, vlastník, supervizor, stav, 1. popis problému,
  2. okamžité opatření, 3. kořenová příčina, 4. nápravné opatření + navázané úkoly,
  5. upravené dokumenty (zaškrtávátka), 6. ověření účinnosti. Původní osmiboxové A3
  (současný stav, cíl, analýza, plán implementace, standard práce) je pryč — stará
  data v dokumentech zůstávají, jen se nezobrazují ani nepřepisují. Nepřidávej boxy
  zpátky bez vyžádání.
- Zaškrtávátka dokumentů jsou v `PS_DOCS` (Karta parametrů, ODS, TPM, Work instruction,
  JobSetup), ukládají se do pole `docs`.
- **Přílohy a fotky** jsou v poli `files`, v úložišti pod `ps/{psId}/…`. Tlačítko
  „📷 Vyfotit" je `<input capture="environment">` — na telefonu otevře fotoaparát.
  Fotka se PŘED nahráním zmenší v prohlížeči (`shrinkImage`, delší hrana 1600 px,
  JPEG 0.72, typicky na pětinu). Nepřeváděj na nahrávání originálu.
- **Termín uzavření** je pole `dueDate`. Když se prošvihne (`psLate`), svítí problem
  solving červeně všude: řádek a odznak v seznamu, řádek na hlavní stránce, hlavička
  i políčko v okně, dlaždice „Po termínu" a řadí se nahoru. Neruš to.
- **Datum uzavření poslední akce** se nikam neukládá, počítá se z navázaných tasků
  (`lastActionClosed` = nejnovější `closedOn` hotového tasku).
- **Nápravná opatření jsou tasky akčního plánu**, ne vlastní kolekce. Tlačítko
  „+ Přidat úkol do akčního plánu" otevře stejné okno jako v Akčním plánu a task
  dostane vazbu `psId` + `psNo`. Kolekce `actions` v kódu zůstává kvůli starým
  záznamům, nová se do ní nezakládají.
- Problém nelze uzavřít, dokud nemá **kořenovou příčinu** a vyplněné **ověření
  účinnosti** (`canCloseWith`). Obojí je povinné — NERUŠ to.
- **Uzavření je na dva kroky a nejde obejít ručně.** Stavy `ke schválení` a `uzavřeno`
  nejsou v rozbalovátku (`PS_LOCKED`), nastaví je jen tlačítka:
  1. koordinátor (`isPsCoordinator` — supervizor problému, kdokoli s pozicí
     „PE coordinator", nebo správce) klikne **Uzavřít a poslat ke schválení**
     → stav `ke schválení`, zapíše se `closeRequestedBy` a `closeRequestedAt`
  2. Engineering Manager (`isEngManager` — jméno z `meta/engcfg.manager`, nebo
     správce) klikne **Schválit a uzavřít** → stav `uzavřeno`, `approvedBy`,
     `approvedAt`, `closedAt`. Může místo toho **Vrátit k dopracování** (s důvodem,
     stav zpět na `opatření`).
  Uzavřený problém už nejde editovat — v patičce zůstane jen Smazat a Zavřít.
- V seznamu: uzavřený je **zeleně** s odznakem „uzavřeno" a řadí se dospod,
  čekající na schválení je **žlutě** s odznakem „ke schválení" (filtr „skrýt
  uzavřené" ho neschová).
- Problem solving smí smazat jen správce (`canImport()`), a to z řádku v záložce
  Problem solving nebo z patičky detailu. Maže se i se svými opatřeními a vždy
  po potvrzení. Na serveru to hlídá `allow write: if isAdmin()`.
- Rozepsané hodnoty v okně problému se před každým překreslením přenesou do
  paměti funkcí `collectPs()`. Bez toho by se text ztratil při odmítnutém uložení.

## Akční plán managementu (záložka Akční plán)
Tabulka tasků přesně podle sloupců, které chce vedení: číslo, oblast, typ, zadáno,
zadal, task, očekávaný výstup–důkaz, owner, termín původní, posuny, platný termín,
počet posunů, stav, po termínu, uzavřeno.
- Oblast je linka nebo proces (IMM, Assembly MFA2, Assembly SK336/PO455/W206,
  Assembly OV51/64, Assembly MBEAM, Slush, Foaming, GB/DP, Gclass).
- Owner může být víc lidí — pole `owners`. Jména se berou z kolekce `users`,
  tedy z Nastavení celého minima. Starší tasky s jedním jménem v poli `owner`
  se pořád zobrazí správně (`taskOwners()`).
- Číslo tasku je PROSTÉ pořadové číslo (1, 2, 3…) z čítače `seqTask`
  v `meta/engcfg`, generuje se TRANSAKCÍ. Žádné předpony podle oblasti.
- Owner se vybírá našeptávačem (řádek + návrhy pod ním), ne checkboxy.
- Task smí smazat jen správce (`canImport()`), a to tlačítkem vpravo v řádku
  tabulky nebo z patičky okna tasku — vždy po potvrzení. Mažou se s ním i jeho
  přílohy v úložišti; navázaný problem solving zůstane. Na serveru to hlídá
  `allow delete: if isAdmin()` u kolekce `tasks`.
- Stroj se vybírá k oblasti. Seznam je v `meta/engcfg.machines` (edituje se
  v modulu Nastavení); když je pro oblast prázdný, nabídnou se linky
  z importovaných prostojů.
- Platný termín, počet posunů a „po termínu" se NIKDY neukládají, počítají se
  z `dueOrig` a pole `moves`. Nepřidávej je do dokumentu.
- Posun termínu jde uložit jen s důvodem — každý posun má datum, důvod, kdo a kdy.
- Barvy drží legendu z Excelu: bílé vyplňuje uživatel, žluté jsou posuny,
  šedé se dopočítají.
- Přílohy jdou do Firebase Storage pod `tasky/<idTasku>/…`, stejně jako nákup
  ukládá do `nabidky/<idPožadavku>/…`. Limit 5 MB na soubor.
- Rozepsané hodnoty v okně se před překreslením ukládají do paměti
  (`collectTask()`, `moveDraft`) — bez toho by se text ztratil při odmítnutém uložení.

### Import akčního plánu z Excelu (ME TASK TRACKER)
V okně Import je třetí volba **📋 Akční plán** (`imp.kind==='tasks'`). Nahraje
Davidův původní excelový tracker (`ME_TASK_TRACKER_Excel.xlsx`) do kolekce `tasks`.
- Čte se jen `.xlsx` (ne CSV), záložka se jmenuje „Task Tracker". Hlavičku i řádek,
  kde začíná, hledá `mtParse` podle názvů sloupců v `MT_HEAD` — na pořadí sloupců
  ani na přesném řádku hlavičky nezáleží.
- Mapování sloupců (NEMĚŇ bez vyžádání): POPIS PROBLÉMU → `task`,
  NÁPRAVNÁ OPATŘENÍ → `output` (očekávaný výstup), ZODPOVĚDNÁ OSOBA → `owners`,
  PLÁN SPLNĚNÍ → `dueOrig`, DATUM VZNIKU → `createdOn`, STATUS → `status`
  (`MT_STATUS`: Complete → DONE, In Progress → IN PROGRESS, On Hold → OPEN,
  Cancelled → CANCELLED). Původní číslo, Projekt, Priorita, Typ úkolu, Okamžitá
  opatření, Dlouhodobé úkoly a Poznámky se slijí do `note`, aby se z Excelu nic
  neztratilo.
- Jméno ownera se normalizuje („Tadeáš Rešl" → `tadeas.resl`, bez diakritiky)
  a páruje se na kolekci `users`. Kdo v Nastavení není, vypíše se v náhledu jako
  varování — task se stejně založí.
- Oblast a stroj se HÁDAJÍ z textu popisu (`MT_AREA_TEXT`, `mtMachine`), potom
  z projektu (`MT_AREA_PROJECT`); když to nejde, dostane task IMM a v poznámce
  příznak „odhad". David si je pak v plánu opraví.
- Id dokumentu je `mt_<původní číslo>_<začátek popisu>`, takže **opakovaný import
  nic nezdvojí** — už existující tasky `runImportTasks()` přeskočí a Davidovy
  úpravy v aplikaci nepřepíše. Nepřeváděj na `addDoc` s náhodným id.
- Čísla tasků se rezervují JEDNOU transakcí nad `meta/engcfg.seqTask` (blok čísel
  dopředu) a zapisují po dávkách 400. Nedělej transakci na každý task.
- Import se zapíše do `dt_imports` jako ostatní importy.

## Záložka Problem solving
Přehled všech 5× proč / A3 z kolekce `problems`.
- **Zakládat A3 smí kdokoli, kdo do modulu smí, na cokoli.** Tlačítko
  „+ Nový A3 problem solving" je v hlavičce seznamu (a v prázdném stavu).
  Otevře `psNewModal()` — linka/stroj (našeptávač `psLineOpts()`: linky z importu
  + stroje z `meta/engcfg.machines` + linky už založených problémů, dá se napsat
  i linka, která v datech ještě není), týden (`psWeekOpts()`), spouštěč
  (`PS_TRIGGERS`) a krátký popis. Po založení se problém rovnou otevře.
  Rozepsané hodnoty drží `collectPsNew()`, aby je chybová hláška nesmazala.
- Když o vybrané lince máme data za ten týden, převezme se z nich výkon a prostoj;
  jinak zůstanou prázdné (`perf:null`). `createProblem(wk, line, trigger, opts)`
  bere vlastní titulek v `opts.title`.
- Druhá cesta zůstává: na **Hlavní stránce** se A3 nabídne sám u linky, která
  spadla pod práh výkonu. Nerušit ani jedno.
- Řadí se podle naléhavosti: eskalace → opatření po termínu → nejstarší. Sloupec
  Opatření ukazuje `hotovo/celkem` a značku `P!`, když chybí preventivní opatření.

## Chování, které se NESMÍ rozbít
- KAŽDÝ nově založený požadavek má VŽDY stav „nový", pro všechny role bez výjimky
  (i skladník a admin). Při zakládání NEBĚŽÍ žádný automatický přeskok na
  „ve schvalování", ani když má požadavek vyplněnou cenu. Vynuceno na třech místech:
  akce `save` (`if(isNew)editing.status='nový'`), funkce `createRequest`
  (`status:'nový'`) a pravidla Firestore (`allow create` povoluje jen `nový`).
- Automatika „cena vyplněná → ve schvalování" (`applyAutoStatus`) platí POUZE při
  POZDĚJŠÍ úpravě existujícího požadavku, ne při jeho založení. Bez ceny zůstává
  „nový" a sklad ho má „poptat" (tlačítko Poptat).
- Ke schválení stačí JEDEN schvalovatel. Schválit lze i požadavek bez ceny.
- Pořadové číslo `NP-<rok>-<XXX>` se generuje TRANSAKCÍ nad `meta/config.seq`.
  Nepřeváděj na obyčejný zápis — jinak dva lidé naráz dostanou stejné číslo.
- Logo „YFAI minimo“ v hlavičce je inline SVG ve funkci `logoSvg()`. Neodstraňuj.
- Podbarvení řádků tabulky podle stavu (nový = bílý). Neruš bez vyžádání.
- Řádek tabulky požadavků (`row-pick`, David, 10/2026): 1. klik ho označí žlutě
  (`pickedReq`), 2. klik na tentýž řádek otevře detail; klik mimo tabulku označení zruší.
- Hromadné schválení (10/2026): první sloupec tabulky má zaškrtávátko (`aprSel`,
  akce `apr-selrow`/`apr-selall`/`apr-bulk`/`apr-clear`). Aktivní jen s `P().approve`
  (Approver, Warehouse Admin, Super Admin), ostatním šedé (disabled). Zaškrtnout lze jen
  `canApproveRow` (neschválené a nezamítnuté); nad tabulkou pak lišta „Schválit vybrané".
  Zápis je stejný jako u jednotlivého schválení (`approvedBy/approvedAt/status/hist`).
  Řádek pod myší je žlutý taky (stejně jako tabulka uživatelů v Nastavení).
- Detail požadavku, záložka **Nákup/příjem**: box „📦 Nákup/příjem“ (req./RFQ/order no., příjem)
  a pod ním box **„🏢 Dodavatel“** (David, 10/2026) — `dodavatel` (TOTÉŽ pole jako v záložce
  Požadavek), `supplierNo`, `supplierIco` (IČO/DIČ), `supplierDue` (splatnost faktur, text).
  Oba boxy edituje jen skladník/admin (`P().edit`), každý má vlastní Editace/Uložit.
  **Učení dodavatelů** (David, 10/2026): uložení boxu Dodavatel = dodavatel POTVRZEN (`supConfirmed`,
  `supConfirmedBy/At`), původní text zadavatele se uloží jako přezdívka (`supAliases`). Našeptávač ve
  formuláři nabízí jen potvrzené názvy (`confirmedSuppliers`); při uložení/importu se napsaný dodavatel
  přepíše na potvrzený (`canonSupplier`, porovnání `supNorm` bez diakritiky a právní formy). Po potvrzení
  se stejně přepíšou i ostatní NEpotvrzené požadavky (zápis do historie). Žádná zvláštní kolekce.
  **Požadavky založené od 26. 10. 2026** (`RECV2_FROM`, `isRecv2(r)` podle `created`) mají v boxu
  jiná pole: Nákup = Nabídka (`offerNo`), RFQ (`rfqNo`), Req.č. (`reqNo`), Objednávka QAD (`qadOrder`),
  Order no. (`orderNo`); Příjem = Dodací list/servisní výkaz (`dlNo`), Datum přijetí, Přijímané množství
  (`receivedQty`), Komentář (`skladComment`). Starší požadavky mají původní pole — neměnit je.
  Nové rozložení mají (11/2026) i starší požadavky ve stavu **nový**; po uložení boxu nebo Správě
  požadavků dostanou příznak `recv2:true` (a stačí i vyplněné offerNo/qadOrder/dlNo), aby po změně
  stavu nepřeskočily zpět na staré rozložení. RFQ no. ve Správě požadavků platí pro staré i nové.
  `collect()` čte jen pole, která jsou na stránce, jinak by uložení smazalo pole druhého rozložení.

### Když server zamítne zápis
Chyby zápisu prohání `writeHint(e)`. Místo anglického „Missing or insufficient
permissions" napíše česky, jaké pozice u přihlášeného aplikace vidí, a podle toho
poradí: pozici má → nejsou publikovaná pravidla Firestore; pozici nemá → ať mu ji
přidají v Nastavení. Nevracej se k vypisování `e.message`.

## Než něco pushneš — kontrola, že nic nechybí
Jedna stránka = jeden `<script type="module">`, takže jediná chybějící pomocná
funkce shodí celé překreslení. Projeví se to zákeřně: stránka se tváří prázdně
a **přestanou fungovat záložky**, protože `bind()` se k navěšení kliknutí
nedostane. Přesně tohle se stalo, když zavádění překladů omylem smazalo `num()`
v Engineeringu — s prázdnou databází to projde, protože `emptyView()` skončí
dřív, a chyba vyleze až nad ostrými daty.

Po každé větší úpravě (hlavně po hromadných záměnách napříč soubory) spusť:

```
for f in *.html; do node -e "
const fs=require('fs');const s=fs.readFileSync('$f','utf8');
const m=/<script type=\"module\">([\s\S]*?)<\/script>/.exec(s); if(!m) process.exit(0);
const js=m[1];
const chybi=['num','esc','toast','T','fmtDur','slug','pct','dateCz','dayCz']
  .filter(n=>new RegExp('\\\\b'+n+'\\\\s*\\\\(').test(js)
         && !new RegExp('(const|let|var|function)\\\\s+'+n+'\\\\b').test(js));
if(chybi.length) console.log('$f CHYBÍ:', chybi.join(', '));"; done
```

A hlavně: **otestuj stránku s daty, ne jen s prázdnou databází.**

## Pracovní postup
- **Změny commituj rovnou do `main` a pushni.** Nezakládej pull request a nenech
  mě nic mergovat — web se z `main` sám vystaví za 1–2 minuty. PR dělej jen tehdy,
  když si o něj výslovně řeknu, nebo když jde o riskantní zásah, který chci
  vidět předem.
- Po pushnutí napiš česky, co se změnilo a na co si dát pozor (a ať dám Ctrl+F5).
- **Než pushneš, změnu vyzkoušej.** Na to je v repozitáři testovací postroj
  s falešným Firebase (Playwright) — proklikej celý průchod, ne jen syntaxi.
- Když měníš datový model nebo role, uprav i `firestore.rules` (a `storage.rules`,
  když jde o přílohy) a **pošli mi text pravidel do chatu** s tím, že je musím
  RUČNĚ publikovat ve Firebase konzoli. Do konzole nevidíš, publikaci dělá člověk.
  Firestore → Rules a Storage → Rules jsou dvě různá místa.
- Nikdy neměň víc věcí najednou, než o kolik jsem požádal. Drobné, přehledné změny.

## Když si nejsi jistý
Radši se zeptej v PR nebo navrhni variantu, než abys přepsal něco z výše
uvedeného seznamu „nesmí se rozbít“.
- **Kontrola účtu při zadání Req.č.**: `reqAccCheck()` v `recv-save` i `save` — nové/změněné `reqNo` → dialog OK/NE s účtem;
  NE → `askText` na nový účet (musí být v `cfg.accounts` a jiný než dosavadní), uloží se `ucet` s reqNo.
  `mgrApply` s `mgr.reqNo` → dialog se seznamem účtů; NE → dialog `kind:"accfix"` (`accFixView`,
  políčko účtu u každého řádku, ověří se v `dlg-yes`), změněné účty se zapíšou s Req no.; Zrušit = nic.

## Modul Dodavatelé – kde poptat (`dodavatele.html`)
Napíšeš díl nebo materiál („dávkovač lepenky", „těsnění") a modul vypíše schválené dodavatele
ze Supplier listu z QAD, u kterých ho jde poptat — s DIČ (kopírování), číslem dodavatele a odkazem do ARES.
- **Kdo tam smí:** hledat každý přihlášený (výchozí „Jen číst"), nahrát nový seznam správci
  (`ADMINS` — i `norkova@minimo.yfai`, Kristýna je Spare Parts Buyer a seznam posílá) a role `admin`.
  Ruční `users.modules.dodavatele` má přednost. **Logika je na pěti místech a musí zůstat shodná:**
  `dodavatele.html` (`dodAccess`), `index.html` (dlaždice přes `resolveModule`), `header.js`
  (`dodavateleLink`), `nastaveni.html` (`resolveModule` + `DOD_ADMINS` + `MODULES_LIST`)
  a `firestore.rules` (`canDodRead`/`canDodWrite`).
- **Import:** tlačítko „⭱ Nahrát nový seznam" → `Supplier list.xlsx` (SheetJS z CDN až při použití).
  List se pozná podle sloupce „Business Relation Name", bere se jen `Active = yes`. Uloží se surové řádky
  `[název, město, adresa, PSČ, země, DIČ, číslo dodavatele, Purchase type, Supplier type]`
  po částech do `dodavatele/c0…` (`CHUNK_BYTES` 650 kB — dokument smí mít max. 1 MiB) jedním
  `writeBatch`, staré přebytečné části se smažou. Import vždy nahradí celý seznam.
  Řádky jsou JSON text, protože Firestore nepovoluje pole v poli.
- **Sortiment v QAD NENÍ** — doplňuje se v kódu: `CATS` (skupiny zboží + slova pro hledání),
  `MAP` (část názvu bez diakritiky → skupiny + poznámka), `HEUR` (odhad z názvu), `FOREIGN`
  (vybraní zahraniční distributoři). Počítá se při načtení (`buildBase`), nic z toho se neukládá —
  oprava sortimentu = úprava `MAP`, bez nového importu. Do výsledků jdou čeští dodavatelé
  `Supplier Type = 3RD` (sloučení podle DIČ) + `FOREIGN`; ostatní jen do hledání podle názvu.
- **Hledání** (`search`): slova bez diakritiky, zkrácená na kmen (`stem`), synonyma v `SYN`
  (lepenka → páska). Body: shoda se skupinou ×10, s poznámkou ×12, s názvem firmy ×15. Služby a úřady
  (`SVC`) a sérioví dodavatelé (`seri`, DIR) se schovávají, pokud se netrefí název.
  `NEAR` = města v okolí Plané (značka „v okolí", volitelně řazení nahoru).

- **Záložka v Nákupu** (Robert, 12/2026): tlačítko „🔎 Dodavatelé" je v řádku akcí vpravo za „Sloupce" (ne v liště záložek; záložka se ukáže jen když je aktivní) a otevře modul v `nakup.html` (`syncDodFrame` — iframe `dodavatele.html?embed=1` v `#dod-host` mimo překreslování, `EMBED` v dodavatele.html skryje záhlaví). Samostatná dlaždice na úvodní stránce ani odkaz v záhlaví se NEPŘIDÁVAJÍ (`index.html`/`header.js` bez změny); stránka `dodavatele.html` zůstává dostupná přímou adresou. Pravidla `firestore.rules` je nutné nasadit do Firebase.
- **E-mail a poptávka** (Robert, 12/2026): u dodavatele s vyplněným „E-mail pro zasílání PL" v nákupních požadavcích (párování JEN podle čísla dodavatele, nejnovější `supplierEmailAt`) karta má uprostřed rámeček „E-mail pro poptávku" (`rfqBox`, na každé kartě; bez adresy „e-mail není k dispozici") s adresou a tlačítkem „📨 Zadat poptávku" (z pole se berou jen adresy, `mailAddrs`; `mailto:`, CZ text s hledaným výrazem, zahraniční anglicky). V záložce se čte z rodiče (`window.minimoSupRows` v nakup.html), samostatně `getDocs(requests)`. Dodavatelé s e-mailem se ve výsledcích (i ve skupinách a celosvětovém seznamu) řadí první (`byScore`).
- **„➕ Založit požadavek"** (Robert, 12/2026): zelený box `reqBox` vedle e-mailového (i v celosvětovém seznamu; skrytý při Nákupu jen pro čtení). Volá `window.minimoNewFromSupplier` v nakup.html (samostatně přes `sessionStorage` `minimo-new-sup`). `supplierRequest` předvyplní dodavatele, číslo, IČO/DIČ, splatnost a e-mail z dosavadních požadavků se stejným číslem (jinak ze seznamu); v novém požadavku je přehled „předvyplněno ze systému". `_preSup` se neukládá; když uživatel dodavatele přepíše, `createRequest` jeho údaje zahodí.
- **Filtr „Pouze firmy s kontaktem"** (Robert, 12/2026): `opt.mail` (pamatuje se), vpravo v řádku voleb. Filtruje hledání, skupiny i celosvětový seznam; bez hledání a skupiny vypíše všechny firmy s e-mailem (řádky mimo hlavní seznam přes `otherRow`).
- U filtru kontaktu je počet firem s e-mailem (`mailCount`: hlavní seznam + zbytek celosvětového).
- **Přílohy a rozepsaný požadavek** (Robert, 12/2026): přidání/odebrání přílohy překresluje okno, proto se nejdřív volá `keepForm()` (collect, prázdná cena zůstane prázdná) a `renderKeepScroll()`. Každé nové překreslení otevřeného formuláře musí nejdřív uložit pole.
- **„🔎 Načti číslo"** (Robert, 12/2026): zelené tlačítko v dlaždici Nabídka (akce `offer-read`, jen kdo smí upravovat a u požadavků s nabídkou) — přečte číslo z už nahrané nabídky (`offerNoFromFile`), stejná pravidla jako při nahrání: nenajde-li, zeptá se; vyplněné a odlišné číslo se před přepsáním potvrdí; kontrola proti PO (`offerVsPo`).
- Sloupec **Schválit** v tabulce požadavků je zelený a popsaný „✔ Schválit" (`.selcol.aprcol`), sloupec hromadné správy má popisek „Správa" — ať se nepletou dvě „vybrat vše".

- **Správa BO** (nakup.html): tlačítko `💼 Správa BO` v liště (vpravo od Dodavatelé) otevře záložku `tab==='bo'` → `boView()`. Zatím jen placeholder, obsah doplní uživatel později.
- **BO – založení** (nakup.html): záložka Správa BO = `listView()` filtrovaný na `bo:true` (běžný seznam BO naopak vynechává, viz `visibleRows`). Tlačítko `+ Založit novou BO` (`new-bo`) otevře stejný formulář s `typ:'Budgetová objednávka'`, `bo:true`, sklad TXT. Číslování `BO-rok-9000` = `nextBoNumber()` (max existujících + 1, bez čítače ve Firestore → žádná změna pravidel); běžné požadavky dál `NP-rok-001` přes meta/config.seq.
- Správa BO vidí a zakládá jen ten, kdo má Správu požadavků (`P().edit`): tlačítko stojí hned vedle ⚙ Správa požadavků, akce `tab`/`new-bo` to hlídají.
- Seznam i ukazatele/počty v Nákupu se berou přes `scopedRows()` (v listView je `rows` zastíněné): v záložce Správa BO jen BO, jinde jen běžné požadavky. Nová místa, co počítají z `rows`, musí použít `scopedRows()`.
- BO mají jen stavy nový / PO ve schvalování / PO odesláno (`BO_ST`, `stList()` – formulář, filtry, hromadná změna ve Správě BO).
- Formulář BO nemá Skladové číslo (TXT), Výrobce, Linku, Stroj ani „Založit jako novou skladovou položku“ (`r.bo?'':…` v modalView, validate je přeskakuje); Stav/Druh/Pořadové č./Priorita jsou v jedné řadě.
- BO: místo Množství a Cena/ks je jedno pole **Výše budgetu** (ukládá se do `cena`, množství 1; z ní se později budou odečítat dodávky). U BO se nepočítá automatický posun stavu po doplnění ceny.
- U BO je **Dodavatel povinný** (validate + hvězdička ve formuláři).
- BO nemají nic ze schvalování: v seznamu nejsou sloupce Schválit/Schválil, lišta hromadného schválení ani filtry Doplnit datum dodání / Po termínu dodání; ve formuláři chybí Schválit/Zamítnout (`tab==='bo'` / `r.bo`).
- Import požadavků: u každého řádku sloupec **Skladová položka** (checkbox) + MIN/MAX – zašedlé, po zaškrtnutí aktivní a povinné (MAX ≥ MIN); ukládá se newStock/min/max (IREQ_COLS `chk`/`stock`, sloupce stojí za Důvodem objednání, ireqValidate, ireqCreate).
- Výběr Linky (formulář i import) překresluje přes `renderKeepScroll()` (zachová posun okna i vodorovný posun tabulky importu), ne holé `render()` – jinak obraz uskočí nahoru/doleva.
- Okno Import požadavků: šířka min(1600px, 90vw), výška 100vh−116px, nahoře odsazené 84 px, aby ho nepřekrývala hlavička aplikace (z-index 60 > overlay 50); tabulka řádků max 54vh.
- Import požadavků: při vodorovném posunu stojí vlevo zaškrtávátko, Skladové č. a Popis (position:sticky, pevné šířky 34/110/300 px – při změně pořadí prvních tří sloupců upravit i CSS `.ireq-tbl th:nth-child(1..3)`).
- Import požadavků: řádek jde označit kliknutím (třída `irpick`, `impReq.picked`) a podbarvuje se pod myší – stejné barvy jako hlavní seznam.
- Uživatele nejde zakládat z aplikace (formulář odebrán na přání uživatele): účty se zakládají ve Firebase → Authentication, profil `users/{uid}` vznikne sám při prvním přihlášení.
- Analytika: **Žebříček dodavatelů** (`anaSupplierView`) – jen stavy ve schvalování/odesláno/doručeno, bez BO, řazeno podle obratu v EUR, objednávka = unikátní Order no. (bez čísla = 1 požadavek), řádek se rozklikne na požadavky. Všechny panely Analytiky (Změny stavu, Měsíční náklady, Žebříček) jsou sbalené do nadpisu – `anaPanel(id,title,body)`, otevřené drží `ana.open`.

## Čerpání z BO (nakup.html)
- Běžný požadavek nese jen `boId`; Vyčerpáno/Rezervováno/Zbývá se počítá z požadavků (`boSums`), nic se neukládá do BO.
- Přiřadit jde jen požadavek ve stavu „schváleno“ a stejného dodavatele (prázdný se doplní z BO): pole v okně požadavku, karta „Čerpání“ v BO, hromadně ve Správě požadavků.
- Čerpání potvrzuje příloha `dodaci` (dodací list / předávací protokol) → stav „doručeno“. Bez ní jen rezervace; zamítnuté se nepočítá.
- Takový požadavek nemá vlastní PO (stavy PO se nenabízí, PO se k němu nevkládá). Překročení budgetu jen po potvrzení. BO s přiřazenými požadavky nejde smazat.
- Náklady jdou přiřadit jen na BO ve stavu „PO odesláno“ (`boOpen`); dřívější přiřazení zůstávají.
- Podmínkou přiřazení je i číslo PL (PL + 6 číslic) v Order no. u BO.
- BO se vybírá v samostatném okně (`boChoose`) se zaškrtávacími políčky, zaškrtnout jde jen jedna; stejné okno používá i Správa požadavků.
- Zbývá-li v BO méně než 30 % budgetu (po přiřazení nebo uložení), `boRenew` jednou založí kopii BO ve stavu „nový“; u staré zůstane `boNext`.
- Tlačítko „Deaktivovat“ v seznamu BO → stav `uzavřeno` (jen BO): nejde z ní čerpat ani se z ní nezakládá kopie.
- Přiřazením k BO se požadavek přepne na „PO odesláno“ (`poSentAt`), odebráním zpět na „schváleno“; dodací list → „doručeno“.
- Číslo BO se u požadavku píše do sloupce Objednávka (samostatný sloupec BO není).
- Správa BO se otevírá vždy s vymazanými filtry i obdobím; filtry ostatních záložek se po odchodu vrátí.

- Žebříček dodavatelů (Analytika): když požadavek nemá dodavatele, počítá se pod výrobcem (jen v žebříčku, data se nemění).
- Řádek „— bez dodavatele —“ je v žebříčku vždy první, bez pořadového čísla a nepočítá se do počtu dodavatelů.
- Správa BO má jen filtry Vše, nový, PO ve schvalování, „PO odesláno - BO k čerpání“ a Uzavřené BO (`boChips`).
- Tlačítko Správa BO má červené upozornění s počtem automaticky založených BO, které jsou ještě ve stavu „nový“ (`boBtn`).
- Analytika: panel „Měsíčně schváleno podle účtů“ (`anaApprovedView`) – podle data schválení, bez zamítnutých a BO.
- Měsíční náklady i schválené přehledy v Analytice nepočítají samotné BO, jen jednotlivá čerpání.
- Stroj / pod-úsek v okně požadavku jde zaškrtnout víc najednou; ukládá se jako text oddělený čárkou (`machList`).
- Okno požadavku: zaškrtávátko SERVIS (`servis`), vylučuje se s „TXT“; volbu „novou skladovou položku“ při SERVIS vůbec nenabízí. Servis nezobrazuje ani skladové číslo (s 📷), druh požadavku a výrobce; pole `popis` se u něj jmenuje „Popis servisu“. Množství u servisu není (ukládá se 1 ks), pole „Cena“, „Dodavatel“ a „Předpokládané datum dodání“ jsou povinné; datum nesmí být v minulosti (kontroluje se u nového nebo změněného data). Pole `notifyEmail` se u servisu jmenuje „Zodpovědná osoba“ a předvyplní se e-mailem zadavatele. Zvláštní chování servisu se teprve doplní.
- Požadavek se zaškrtnutým SERVIS dostane při založení číslo SP-rok-10000, 10001… (`nextSpNumber`); u uloženého požadavku se po zaškrtnutí SERVIS číslo při uložení přečísluje na SP (staré je v historii).
- Karta Čerpání u BO: tlačítko „+ Přidat dopravu“ (šedé, pod „Přidat existující požadavky“). Zadá se částka v Kč (lze přepnout na USD/EUR); uloží se do pole `doprava` BO [{id,castka,mena,datum,by}], počítá se jako vyčerpáno (přepočet kurzem na měnu BO), zapíše se do historie BO; v tabulce čerpání jde řádek Doprava odebrat. Při překročení budgetu se systém zeptá.
- Čtení textu z PDF (`ireqPdfLines(file,true)`): pdf.js odděluje znaky s diakritikou do samostatných kousků („Nab í dka“); režim `tight` je spojí podle mezer, používá ho hledání čísla nabídky (`offerNoFromFile`) i čtení PO (`poText`). Import položek z PDF zůstává na původním řazení.
- BO má pole `nCode` (N-code) a `fCode` (F-code) hned za popisem (popis je u BO poloviční). Povinná u každé BO (i starší BO se bez nich neuloží). Automaticky založená BO je zdědí.
- Sloupec Objednávka v tabulce ukazuje i N-code a F-code (u BO); filtr sloupce Objednávka v nich hledá.
- BO dodavatele „Lama agency s.r.o.“ (`BO_FEE_SUP`, `BO_FEE_PCT`=5): k ceně každého přiřazeného požadavku (bez DPH) se přičítá 5 %, vidět jako řádek „příplatek“ pod požadavkem v kartě Čerpání a odečítá se z budgetu (`boRate`, `boFee`, `boCost`). Platí i při kontrole překročení budgetu; doprava se nenavyšuje.
- Okno nového požadavku (ne BO): dokud není napsané skladové číslo nebo zaškrtnuté TXT či SERVIS, jsou ostatní pole, přílohy a tlačítko Založit neaktivní (`applyPickLock`, kontrola i ve `validate`).
- Nový požadavek má tři vzájemně se vylučující volby: „Existující skladová položka“ (`#e-exist`, jen v paměti `_exist`; odemkne skladové číslo a 📷, to je pak povinné, „založit jako novou skladovou položku“ je neaktivní), TXT, SERVIS.
- Volba TXT se v okně požadavku jmenuje „Neskladová položka“ (`#e-txt`, v datech dál `sklad:"TXT"`); skladové číslo nevyžaduje a „založit jako novou skladovou položku“ je u ní aktivní.
- Volba SERVIS se v okně požadavku jmenuje „Servis-služba“ (v datech dál pole `servis`).
- „+ Import požadavků“: každý řádek má povinný sloupec „Typ položky“ (`volba`: nesklad / servis / exist, jde doplnit i hromadně). nesklad → `sklad:"TXT"`, jde zaškrtnout nová skladová položka; exist → povinné skladové číslo; servis → číslo SP, povinná cena, dodavatel, datum (ne v minulosti), uloží se 1 ks s celkovou cenou.
- Analytika → „PO ve schvalování — priorita vysoká a kritická“ (`anaPoView`, Robert, 12/2026): číslo, popis, Req., porovnání se stavem před 7 dny (dopočet z `hist` v `anaStatusAt`), tlačítko „✉️ Odeslat e-mailem“ otevře `mailto:` bez adresáta, odesílá se ručně.
- Tlačítko „Odeslat e-mailem“ v tomto panelu zkopíruje formátované tabulky do schránky (`anaPoMailHtml`, `text/html`) a otevře prázdný `mailto:`; uživatel vloží Ctrl+V (`mailto:` HTML neumí).
- **Uzavírání servisů (SP)** (Robert, 12/2026): SP po termínu bez přílohy `dodaci` = `spLate` → okno vystavovateli (`spTick`), štítek v tabulce, filtr „⚠ Neuzavřené servisy“ s „✉️ Připomenout“. Po nahrání přílohy `dodaci` se stav přepne na doručeno (`spSweep`, jen klient s právem `edit` — pravidla Firestore autorovi dovolí jen files+hist; jednou, značí `spClosedAt`).
- Termín u servisu (Robert, 12/2026): povinný vždy, i u nového s přiloženým PO; v tabulce ho u SP nejde smazat ani dát do minulosti, hromadně nejde dát do minulosti. SP bez termínu má v tabulce štítek „⚠ Chybí datum“.
- **Úpravy zadavatelem po schválení** (Robert, 12/2026): tlačítko „✏️ Upravit cenu, termín…“ v detailu (`canAuthorEdit`, `authorEditOpen`), jen vlastní nedoručený požadavek, ne BO. Schválení zůstává vždy; zdražení se označí v `priceChange` (štítek + filtr, „✓ Beru na vědomí“ pro edit/approve). Vyžaduje blok `match /requests` z `firestore.rules` publikovaný v konzoli Firebase.
- **Připojení k Firestore v Nákupu** (12/2026): `initializeFirestore(..., {experimentalAutoDetectLongPolling:true})` místo `getFirestore` — pomáhá, když Edge u některého uživatele blokuje běžné spojení („client is offline“).

## Pravidelné požadavky (nakup.html)
- V požadavku volba **Pravidelný požadavek** (měsíc / čtvrtletí / půlrok / rok) + datum **platí do** (pole `recur`, `recurUntil`). Před koncem platnosti (14 dní u měsíčního, 20 dní u delších období) založí aplikace sama následující požadavek (`recurSweep()`, volá se z `spTick()` při každém překreslení): kopie údajů (`RECUR_COPY`), stav nový, platnost (i datum dodání) posunutá o období, stejný zadavatel, cena beze změny. Následovník má pevné id `rc_<id původního>` (vznikne jen jednou) a pole `recurFrom`/`recurFromNo`.
- Běží u klienta (žádný server): zadavatel zakládá své, uživatel s právem editace všechny. Pro zakládání za jiného zadavatele musí pravidlo `create` v `requests` povolit `canEdit()` (viz firestore.rules). Bez něj se sweep po prvním `permission-denied` v dané relaci zastaví.
- Tabulka: štítek 🔁, filtr „🔁 Pravidelné“. Ukončení = nastavit volbu na „— ne —“ (u existujícího požadavku jen editor). BO se neopakuje. Tlačítko Kopie opakování nepřenáší.
- Pravidelné požadavky vidí a nastavuje jen ten, kdo vidí Správu BO (`P().edit`: skladník, administrátor): pole ve formuláři, štítek 🔁 i filtr. Zadavatel je nevidí (automatické zakládání ale běží dál).
- Tlačítko **Správa PP** (jen `P().edit`) otevře okno `ppView()` (stav `pp`): seznam aktivních pravidelných plateb (poslední v řadě, bez následovníka) s datem založení dalšího, akce Otevřít / Ukončit opakování, + Nová pravidelná platba, a vyhledání existujícího požadavku s nastavením období a platnosti (`pp-set`).
- Pravidelná platba (`recur` vyplněno) nemá pole Linka, Stroj/pod-úsek ani Předpokládané datum dodání (skryté ve formuláři i detailu, nevyžadují se, SP nehlásí „Chybí datum“, nepočítá se do filtru „doplnit datum dodání“). Přepnutí volby na „— ne —“ pole vrátí.
- Pravidelná platba má pole N-code a F-code (povinná jako u BO) a při automatickém založení se kopírují dál.
- **PO vložené až po dodacím listu:** když má neservisní, nerozpočtový požadavek v přílohách dodací list a ještě nemá datum příjmu, zobrazí se při vložení PO hláška „Už dodáno — zapříjmovat“ (`handleFilesBase`, `lateDl`). Teprve po jejím potvrzení se PO nahraje jako obvykle a do historie přibude zápis.
- **Čtečka PDF bez AI umí dodací listy** (`ireqPdfItemsDelivery`): po záhlaví tabulky „Pos. Menge Bezeichnung“ / „Pozice Množství Popis“ bere řádky „pořadí množství popis“ jako položky, další řádky (S/N, poznámky) přilepí k popisu, končí u „Lieferung erhalten“, „Celkem“ apod. Zkouší se jako první, pak číslované bloky a plochý odhad. Do `IREQ_PDF_SKIP` přibyly bankovní/firemní patičky (Konto, BLZ, SWIFT, Ust-IdNr, Steuer, HRB, Tel., Fax). AI (Gemini) zůstává hlavní čtečkou; tohle je záloha.
- **Analytika → panel „Vložené dodací listy“** (`anaDlView`, `anaDlData`, `anaPl`): řádek = jeden dodací list (příloha cat `dodaci`, bez BO): datum a jméno z přílohy (`at`, `by`), popis s 📌 důvodem, č. požadavku, číslo PL a poznámka „⚠ dodáno dříve než bylo PL“. PL se bere průběžně z požadavku (Order no. / číslo PO z dokumentu / název PO), takže se po pozdějším vložení PO samo doplní. „Dříve“ = podle pořadí v historii (jinak podle data příloh); u SP se poznámka nehlásí. Požadavek se otevře klikem na datum nebo popis; č. požadavku, jméno a PL jdou označit a zkopírovat.
- Panel Vložené dodací listy: požadavek se otevře jen klikem na **datum nebo popis**; č. požadavku, kdo a číslo PL jdou označit a zkopírovat.
- Vložené dodací listy: na začátku řádku zaškrtávátko **Vyřízeno** (zešedne a přeskočí do rozklikávací sekce „✔ Vyřízeno“), sloupce Datum, Č. požadavku, Kdo, Číslo PL jsou vlevo, Popis a editovatelná **Poznámka** vpravo. Ukládá se do požadavku jako `dlReview: [{k: cesta přílohy, done, by, at, note}]` (`anaDlSet`); zapisuje jen kdo má právo editace (admin).
- **Příjem dodacích listů** (tlačítko 📦 v řadě tlačítek, jen skladník a výš; `dlr`, `dlrView`, `dlrAiExtract`, `dlrMatch`, `dlrDone`): okno ve dvou polovinách. Vlevo se přetáhne sken DL (PDF/obrázek do 5 MB), Gemini přečte dodavatele, č. DL, datum, čísla PL, ručně dopsaná NP/SP a položky (kód, popis, dodaný počet); údaje jdou ručně opravit a „Vyhledat požadavky“. Vpravo požadavky: shoda podle PL nebo č. požadavku (silná, ostatní se pak skryjí), jinak podle dodavatele a slov v popisu; požadavek s jiným PL se vyřadí; porovnání počtu z DL a objednaného; ruční dohledání požadavku. U každého `Označit jako doručeno` (zadá se přijatý počet; při menším počtu se potvrdí částečná dodávka): stav doručeno, receivedQty, receivedDate, dlNo, sken DL se připojí jako příloha „dodací“ (jednou nahraný, shared) a zapíše se do historie. Nesahá na BO a zamítnuté.
- Příjem dodacích listů: po označení „doručeno“ se jako u příjmu v detailu nabídne e-mail zadavateli (`offerDeliveryMail`, mailto – odešle uživatel v Outlooku).
- Příjem DL – párování řádku DL k požadavku (`dlrMatch`): porovnává se kód i popis řádku s popisem požadavku, čísla/kódy váží víc než obyčejná slova (společné „hydraulická hadice“ nerozhoduje), řádek se přijme jen když jednoznačně vyhraje a rozměry/kód sedí (smí chybět jen koncový kód dodavatele); jinak karta ukáže „❓ řádek nelze jednoznačně určit“. Na kartě je vidět „řádek DL: …“, se kterým se počet porovnává.
- Příjem DL: řádky dodacího listu jsou očíslované; nalezený požadavek má na kartě stejné číslo na zeleném podkladu (`dlrNum`), řádek DL, ke kterému se žádný požadavek nenašel, má číslo červené.
