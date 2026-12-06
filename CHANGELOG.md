# Přehled změn

Verze se číslují `hlavní.vedlejší.oprava`. Tento přehled se uživatelům ukazuje v aplikaci („Co je nového“); části mezi `<!-- interní -->` a `<!-- /interní -->` jsou jen pro správce a v aplikaci se nezobrazí. Verze se značkou `<!-- bez oznámení -->` po aktualizaci nevyvolá oznámení. Každá verze má v gitu tag (`v1.0.0`, `v1.0.1`…), na který se dá vrátit – postup je v README v části „Návrat k předchozí verzi“. Číslo verze, datum sestavení a commit ukazuje aplikace v „⋯“ → O aplikaci.

## v1.3.0 – blokovaný úkol nelze dokončit (6. 12. 2026)

**Změněno**
- Úkol, který čeká na nedokončený úkol nebo na milník, jehož datum ještě nenastalo, **už nejde označit jako hotový**. Zaškrtávací políčko má zámek; klepnutím se zobrazí „Nelze dokončit – čeká na: …“ a názvy blokujících úkolů jdou klepnutím vystředit. Zrušit takový úkol lze.
- V detailu je tlačítko Hotovo (i Hotovo ve výběru stavu) neaktivní a pod ním je vysvětlení se seznamem blokujících úkolů.
- Hromadné „Označit jako hotové“ blokované úkoly přeskočí, ostatní dokončí a oznámí např. „2 úkoly nebyly označeny jako hotové – čekají na blokující úkoly“.
- Jakmile se blokující úkol dokončí nebo zruší, nastane datum milníku nebo se závislost odstraní, úkol jde hned dokončit.

**Vaše data se nemění**
- Úkoly, které už jsou Hotovo a čekají na nedokončený úkol, zůstávají Hotovo. Jsou jen označené ⚠ „Hotovo, ale blokující úkol „…“ není dokončen“ (do zvonečku se nepřidávají).
- Znovu otevřít úkol, na kterém závisí už dokončené úkoly, lze – aplikace na ně jen upozorní. Stejně tak lze vytvořit závislost na už hotový úkol.

<!-- interní -->
**Pro správce**
- Pravidlo je na jednom místě: `canComplete()` v `src/model/blocking.ts`; vynucuje ho `setStatus()` (`src/model/hierarchy.ts`) a `setStatusMany()` (`src/model/bulk.ts`), které používají všechny cesty v aplikaci.
- Formát dat, `SCHEMA_VERSION` (4) ani formát souborů se nemění, žádná migrace.
<!-- /interní -->

## v1.2.0 – barevné uzly podle projektu (6. 12. 2026)

**Přidáno**
- Nová volba v „⋯“ → **Barevné uzly podle projektu**: úkoly, podúkoly a milníky dostanou světlé pozadí v barvě svého projektu, takže je na první pohled vidět, kam patří. Projekty zůstávají beze změny.
- Volba je ve výchozím stavu **vypnutá** – vzhled mapy se po aktualizaci nemění. Pamatuje si ji jen prohlížeč, do mapy ani souboru se neukládá.
- Úkol sdílený mezi více projekty a úkol bez projektu zůstávají neutrální. Hotové a zrušené úkoly zůstávají šedé a přeškrtnuté.
- Vysvětlení je v Nápovědě („?“) v části „Barevné uzly podle projektu“.

<!-- interní -->
**Pro správce**
- Barva se počítá čistou funkcí `projectTints` (`src/model/tint.ts`) přes všechny cesty k projektu; uzel ji dostává jako CSS proměnnou `--node-tint`, zapnutí je třída `tint-nodes` na `<html>` (přepnutí nepřekresluje uzly přes React).
- Průhlednost: světlý režim 15 % (rámeček 40 %), tmavý 24 % (rámeček 45 %), hotové a zrušené 3 % / 2 %. Kontrast textu ≥ 4,5 : 1 pro všech 20 barev hlídá `tests/contrast.test.ts`.
- Formát dat ani `SCHEMA_VERSION` (4) se nemění.
<!-- /interní -->

## v1.1.1 – oznámení o aktualizaci jen u změn pro uživatele (5. 12. 2026)
<!-- bez oznámení -->

<!-- interní -->
**Pro správce**
- Oznámení „Aplikace byla aktualizována“ se ukáže jen u verzí, které mají v tomto přehledu změny pro uživatele (verze se značkou `<!-- bez oznámení -->` ho nevyvolají). Pro v1.1.0 a v1.1.1 se oznámení nezobrazí; uživatelům, kterým se po v1.1.0 už ukázalo a nezavřeli ho, zmizí.
- „Co je nového“ v aplikaci vynechává části označené jako interní (testovací verze, postup vydávání).

Formát dat ani `SCHEMA_VERSION` (4) se nemění.
<!-- /interní -->

## v1.1.0 – zálohy před aktualizací (5. 12. 2026)
<!-- bez oznámení -->

**Přidáno**
- **Zálohy před aktualizací:** před prvním spuštěním nové verze a před každým převodem dat si aplikace v prohlížeči uloží zašifrovanou kopii předchozího stavu (poslední 3 kopie s verzí a datem).
- V „⋯“ → O aplikaci je sekce **Zálohy před aktualizací** s tlačítky **Obnovit** (s porovnáním obou verzí a potvrzením; současný stav se předtím také zazálohuje) a **Stáhnout jako soubor** (šifrovaný soubor mapy, který otevře i starší verze aplikace se stejným schématem).
- Když se data v prohlížeči nepodaří převést do nové verze, aplikace je nezmění, ohlásí chybu a nabídne **Stáhnout původní data jako soubor**.
- Po budoucích aktualizacích se jednou zobrazí oznámení **„Aplikace byla aktualizována na verzi X“** s tlačítkem **Co je nového**. Přehled změn najdete i v „⋯“ → O aplikaci.

<!-- interní -->
**Pro správce**
- **Testovací verze** na samostatné adrese (https://mmfiser-test.github.io/MIND-MAP/) pro ověřování změn před vydáním. Je výrazně označená (pruh „TESTOVACÍ VERZE“, oranžová barva, „[TEST]“ v titulku) a má úplně oddělená data i soubory (`.mapa-test.txt`).
- Ostrá verze odmítne soubor z testovací verze hláškou „Tento soubor pochází z testovací verze aplikace“.
- V „⋯“ → O aplikaci je uvedené prostředí (ostrá / testovací verze).
- Postup vydávání: větev → testovací verze → schválení → `main` s novou verzí, záznamem zde a tagem (README, „Jak vydat novou verzi“).
- Ruční nasazení libovolného tagu zůstává (README, „Návrat k předchozí verzi“).

Formát dat ani `SCHEMA_VERSION` (4) se nemění a verze databáze v prohlížeči také ne – soubory uložené ve v1.1.0 otevře i v1.0.0 a návrat na v1.0.x je bezpečný (zálohy starší verze jen ignoruje).
<!-- /interní -->

## v1.0.1 – oprava ukládání (24. 11. 2026)

**Opraveno**
- Tlačítko **Uložit** mohlo po prvním použití přestat reagovat (po Stornu ve výběru souboru nebo po úspěšném uložení). Příčina: na některých počítačích (spravovaný Chrome se zásadami, bezpečnostní software zachytávající výběr souboru nebo zápis) se výběr souboru, žádost o oprávnění nebo zápis nikdy nedokončí a aplikace zůstala „uprostřed ukládání“ – další kliky potichu ignorovala.
- Ukládání a otevírání běží pod hlídaným zámkem: klik během běžícího ukládání ukáže „Ukládání ještě probíhá…“, žádný klik už není tichý.
- Pojistka: operace, která neskončí do 60 s (mimo dobu otevřeného dialogu), se uvolní a aplikace nabídne **Stáhnout soubor**.
- Zaseknutý nebo zásadami zakázaný přímý přístup k souborům aplikace pozná, oznámí („Prohlížeč na tomto počítači nepovoluje přímé ukládání do souborů – soubor se stáhne do Stažených souborů“) a do konce sezení ukládá stažením a otevírá obyčejným výběrem souboru.
- Zápis do souboru, čtení před přepsáním, uložení nastavení a automatické ukládání pracovní kopie mají časové limity; jeden zaseknutý zápis už nezablokuje další.
- Nový dialog aplikace už nepřepíše otevřený dialog bez odpovědi (dřív mohla akce čekající na odpověď zůstat viset).

**Přidáno**
- Diagnostické záznamy v konzoli prohlížeče s předponou `[mapa]` (jen názvy kroků ukládání a otevírání, žádná data) – při potížích pomohou zjistit, kde se operace zastavila.
- Číslo verze v „⋯“ → O aplikaci a v Nastavení.
- Ruční nasazení libovolné verze (tag / commit) přes GitHub Actions.

Formát dat ani `SCHEMA_VERSION` (4) se nemění – soubory uložené ve v1.0.1 otevře i v1.0.0.

## v1.0.0 – dokončená aplikace (19. 11. 2026)

Stav po fázi 5:
- myšlenková mapa s projekty, úkoly, milníky, hierarchií včetně sdílených uzlů, závislostmi a souvislostmi;
- stavy, priority, termíny se zvýrazněním, procenta projektů, checklist, štítky, ikony, koš;
- sbalování větví, automatický detail podle zoomu, zvětšování uzlů při oddálení, minimapa, kruhový ovladač;
- vyhledávání, filtry, zvoneček s kolizemi termínů, výběr více uzlů a hromadné akce;
- zamykání pozic, automatické uspořádání větví, nápověda, O aplikaci;
- šifrovaná pracovní kopie v prohlížeči a šifrované soubory (AES-GCM, PBKDF2), offline provoz;
- schéma dat verze 4.
