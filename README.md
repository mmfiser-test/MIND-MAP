# Mapa projektů

Myšlenková mapa a správa projektů a úkolů pro jednoho uživatele. Jde o statickou webovou aplikaci bez serveru a bez databáze: data zůstávají v zařízení, vždy zašifrovaná. Mezi zařízeními se přenášejí šifrovaným souborem (např. přes OneDrive).

Aktuální stav: **dokončeno (fáze 1–5)**. Návod pro uživatele je v [NAVOD.md](NAVOD.md).
- **Fáze 1:** plocha, uzly, hierarchie včetně sdílených uzlů, rejstřík, detail, Zpět/Znovu, šifrované ukládání, offline.
- **Fáze 2:** stavy a priority, datumy se zvýrazněním termínů, procenta projektů, checklist, štítky, ikony, koš.
- **Fáze 3:** závislosti a souvislosti, milníky, sbalování větví, kolize termínů.
- **Fáze 4:** automatický detail podle zoomu, zvětšování uzlů při oddálení, vyhledávání, filtry, zvoneček, výběr více uzlů.
- **Fáze 5:** zamykání pozic, automatické uspořádání větví, minimapa, kruhový ovladač posunu, nápověda, O aplikaci, uvítání, výkonový test.

## Projektová logika (fáze 2)

### Stavy a priority
- **Stavy:** Nový, Probíhá, Čeká, Blokováno, Hotovo, Zrušeno. **Priority:** Nízká, Střední, Vysoká, Kritická.
- Nastavují se v detailu nebo v kontextové nabídce (Stav…, Priorita…).
- **Zaškrtávací políčko** na úkolu označí úkol jako Hotovo. Zrušení zaškrtnutí úkol znovu otevře (stav Probíhá).
- **Hotové a zrušené** uzly jsou šedé a přeškrtnuté; Zrušeno má jinou ikonu než Hotovo.
- **Úkol s podúkoly** ukazuje počet hotových přímých podúkolů (zrušené se nepočítají). Stav úkolu se tím nemění, nastavuje se vždy ručně.

### Datumy a termíny
- **Projekt:** zahájení a deadline. **Úkol:** začátek a termín dokončení.
- Ukládají se jako lokální datum `YYYY-MM-DD` bez času a časové zóny.
- **Termín na nepracovní den** (sobota, neděle, státní svátek) se automaticky posune na poslední pracovní den před ním a aplikace to oznámí. Totéž se stane při načtení starších dat. Datum zahájení a začátku se neposouvá.

| Kdy | Zvýraznění termínu na uzlu |
| --- | --- |
| do termínu zbývají 1–3 pracovní dny | oranžové podbarvení |
| dnes je den termínu | červené podbarvení + jemné pulzování (při omezení animací jen červené) |
| termín uplynul | červené podbarvení |
| uzel je Hotovo nebo Zrušeno | bez zvýraznění |

- **„Zbývající pracovní dny“** jsou pracovní dny v intervalu (dnes, termín], tedy bez dneška a včetně dne termínu. Pracovní den není sobota, neděle ani svátek.
- **Svátky ČR** se počítají offline pro libovolný rok:
  - pevné: 1. 1., 1. 5., 8. 5., 5. 7., 6. 7., 28. 9., 28. 10., 17. 11., 24.–26. 12.;
  - pohyblivé: Velký pátek a Velikonoční pondělí (Velikonoce se počítají algoritmem).
- **Termín dříve než začátek** je povolený, ale aplikace upozorní:
  - oznámením při nastavení data;
  - oranžovou hláškou v detailu;
  - ikonkou ⚠ na uzlu (vysvětlení v tooltipu nebo po klepnutí).
  Kontroluje se i po automatickém posunu termínu a při načtení dokumentu. Stejné datum je v pořádku.
- **Přechod přes půlnoc:** zvýraznění se přepočítá samo, i když je aplikace otevřená přes noc nebo se vrátí z pozadí.

### Procento dokončení projektu
- Počítají se jen **úkoly přímo pod projektem**, podúkoly ne.
- Procento = hotové / všechny; **zrušené úkoly a milníky se nezapočítávají**.
- **Sdílený úkol** se započítá do každého projektu, pod kterým je přímo.
- Projekt bez započítatelných úkolů ukazuje „–“.

### Checklist, štítky, ikony
- **Checklist** v detailu: Enter přidá další položku, Backspace v prázdné položce ji smaže, pořadí se mění tažením za úchyt (myš i prst). Na uzlu se ukazuje „2/5“. Checklist neovlivňuje stav ani procenta.
- **Štítky:** našeptávání z již použitých štítků, přidání Enterem, odebrání křížkem. Na uzlu se zobrazí 2 štítky a zbytek jako „+N“.
- **Ikony projektů a úkolů:** 58 ikon ve skupinách IT, Hardware, Železnice, IZS a Management s vyhledáváním podle českého popisku (bez ohledu na diakritiku). Ikona se zobrazí na uzlu i v rejstříku.

### Koš
- Smazání přesune uzel i s větví do koše. Vazby zůstanou v dokumentu jako neaktivní, takže obnovení vrátí rodiče, pořadí mezi sourozenci i pozici.
- **Sdílený uzel** s rodičem mimo mazanou větev zůstane na ploše; vazba do větve se vrátí po jejím obnovení.
- **Obnovení s komplikací:**
  - Když byl původní rodič mezitím trvale smazán, obnovený uzel zůstane volně na ploše a aplikace to oznámí.
  - Když by obnovená vazba vytvořila cyklus, zahodí se a aplikace oznámí, který uzel ztratil kterého rodiče.
- **Trvalé smazání** a **Vysypat koš** odstraní uzly i všechny jejich vazby, takže v souboru nezůstanou osiřelé vazby.
- Smazání i obnovení jde vrátit tlačítky Zpět/Znovu.

## Vazby, milníky a sbalování (fáze 3)

### Typy vazeb
| Typ | Význam | Vzhled |
| --- | --- | --- |
| Hierarchie | rodič → poduzel (víc rodičů = sdílený uzel), cykly zakázané | plná čára v barvě projektu rodiče |
| Závislost | A blokuje B, cykly zakázané | čárkovaná čára se šipkou u B, v barvě projektu blokujícího uzlu |
| Souvislost | volný odkaz bez logiky, cykly povolené | tečkovaná šedá čára |

- **Projekty jsou vždy na nejvyšší úrovni:** projekt nemůže být v hierarchii podřízený žádnému uzlu (ani jinému projektu). Platí to pro tažení, Propojit, přepojení vazby, Přesunout pod…, Přidat rodiče, rejstřík i obnovení z koše. Závislosti a souvislosti s projekty jsou povolené.
- Všechny typy používají plovoucí vazby (střed nejbližší hrany). Souběžné vazby mezi stejnou dvojicí uzlů se odsadí do oblouku.
- Vazba na sebe a duplicitní vazba stejného typu (u souvislosti v obou směrech) nejsou dovolené. Pokus o cyklus aplikace odmítne a vypíše uzly v cyklu.
- **Vytvoření myší:** po najetí na uzel se ukážou konektory na čtyřech hranách; tažení na jiný uzel otevře nabídku Závislost / Souvislost / Přidat jako poduzel.
- **Vytvoření na telefonu:** tlačítko **Propojit** (horní lišta, kontextová nabídka, detail) → klepnutí na cílový uzel → stejná nabídka.
- **Úprava:** klik na čáru vazbu zvýrazní a otevře nabídku (otočit směr, změnit typ, změnit zdroj/cíl, odstranit, u hierarchie odpojit od rodiče). Konec vybrané vazby jde myší přetáhnout na jiný uzel. Odstranění vazby nikdy nemaže uzly, vše jde vrátit tlačítkem Zpět.
- Po výběru uzlu se zvýrazní jeho vazby a propojené uzly, ostatní se ztlumí (vypínač v menu „⋯“). Detail uzlu má sekci **Vazby** (Nadřazené, Podřízené, Blokuje, Je blokován, Souvisí).

### Blokující závislosti
- Úkol nebo milník, který čeká na nedokončený uzel, má na mapě **zámek**; tooltip / klepnutí vypíše, na čem čeká. Stav se automaticky nemění.
- **Od v1.3.0 blokovaný uzel nelze nastavit na Hotovo** (ostatní stavy včetně Zrušeno ano). Pravidlo je jediná čistá funkce `canComplete()` v `src/model/blocking.ts`; vynucuje ho `setStatus()` (`src/model/hierarchy.ts`) i hromadné `setStatusMany()` (`src/model/bulk.ts`), takže platí pro všechny cesty:
  - zaškrtávací políčko na ploše a tlačítko Hotovo / výběr stavu v detailu → `toggleDone` / `setStatusOf` (`src/app/actions.ts`),
  - kontextová nabídka (Hotovo, Stav…) → `setStatusOf`, u výběru `setStatusOfSelection`,
  - hromadné akce výběru (Označit jako hotové, Stav) → `setStatusOfSelection` (`src/app/bulkActions.ts`): blokované přeskočí a oznámí jejich počet.
  - Klávesové zkratky ani rejstřík stav nemění.
- Klik na Hotovo u blokovaného úkolu není tichý: oznámení „Nelze dokončit – čeká na: …“ s klikacími názvy (vystředí uzel). Políčko na ploše má zámek, v detailu je Hotovo neaktivní s vysvětlením.
- **Existující data se nemění:** úkol, který už je Hotovo a má aktivní blokující závislost, zůstane Hotovo a dostane ⚠ „Hotovo, ale blokující úkol „…“ není dokončen“ (`doneButBlocked()`; do zvonečku se nepřidává). Znovu otevření blokujícího úkolu, nová závislost na hotový úkol nebo posun milníku jsou povolené, jen ohlásí dotčené úkoly (`warnNewlyDoneBlocked()` v `src/app/linkActions.ts`). Zpět / Znovu vrací libovolný dřívější stav.
- Blokující uzel v koši se nepočítá. Milníky nemají stav – pravidlo se jich jako blokovaných netýká.
- Milník blokuje, dokud jeho datum nenastalo (v den milníku už ne, bez data neblokuje).

### Milníky
- Tlačítko **Milník** v horní liště (pod vybraný projekt/úkol, bez výběru doprostřed plochy) a v kontextové nabídce.
- Zubaté okraje v barvě projektu. Obsah: název, datum, ikona, štítky, poznámky, vazby. Nemá stav, prioritu, checklist ani poduzly.
- Nezapočítává se do procent ani počtu úkolů projektu.
- Datum se posouvá z víkendu/svátku stejně jako termíny; „blíží se“ a „dnes“ jako u termínů, po datu neutrálně šedě s ✓.

### Sbalování větví
- Tlačítko na uzlu (pravý dolní roh), **mezerník**, kontextová nabídka, v rejstříku nabídka položky („Sbalit na mapě“). Šipka v rejstříku dál rozbaluje jen strom rejstříku.
- Sbalený uzel ukazuje počet skrytých uzlů („+12“). Menu „⋯“: **Sbalit vše na projekty**, **Rozbalit vše**.
- Uzel je skrytý, jen když žádná jeho cesta ke kořeni nevede přes samé rozbalené předky (sdílený uzel s jedním rozbaleným rodičem zůstává vidět).
- Vazba do skryté větve se vykreslí poloprůhledně do nejbližšího viditelného předka; víc takových vazeb mezi stejnou dvojicí se sloučí do jedné čáry s číslem (klepnutí ukáže seznam a umí skrytý uzel zobrazit).
- Výběr skrytého uzlu (z rejstříku, z detailu, ze seznamu vazeb) jeho předky rozbalí.

### Kolize termínů
- **Závislost:** blokovaný uzel má termín dříve nebo ve stejný den jako blokující (u milníku jeho datum).
- **Hierarchie:** poduzel má termín později než nadřazený úkol / deadline projektu (sdílený uzel vůči každému rodiči).
- Termín dříve než začátek (z fáze 2) zůstává.
- Uzly s kolizí mají ⚠ s vypsanými důvody, dotčená vazba je oranžová. Nová kolize při změně termínu nebo vazby se oznámí. Hotové, zrušené a smazané uzly se nepočítají.

### Koš a vazby
Závislosti a souvislosti smazaného uzlu zůstanou neaktivní a obnovení je vrátí (s kontrolou cyklů). Trvalé smazání je odstraní.

### Verze dat
Schéma dokumentu je ve verzi **4**. Soubory a lokální data ze starších verzí se při načtení převedou automaticky. Verze 4 odebere hierarchické vazby, ve kterých byl projekt poduzlem, a po načtení oznámí, kolik vazeb a u kterých projektů odebrala. Soubor z novější verze aplikace se neotevře; aplikace nabídne kontrolu aktualizace.

## Přehled a orientace (fáze 4)

### Automatický detail podle zoomu
| Úroveň | Zoom | Co je vidět |
| --- | --- | --- |
| Přehled | pod 35 % | jen projekty a uzly bez rodiče (velký název, procento, deadline, ⚠ s počtem úkolů po termínu) |
| Projekty a úkoly | 35–60 % | navíc přímé úkoly a milníky (jen název, termín, zámek, ⚠) |
| Vše | od 60 % | všechny uzly |

- Mezi úrovněmi je hystereze ±3 procentní body (nahoru se přepne až při 38 % / 63 %, dolů při 32 % / 57 %), takže uzly na hranici neblikají.
- Je to jen zobrazení: nemění uložené sbalení ani pozice. Ručně sbalená větev zůstává sbalená i při plném detailu.
- Skryté uzly používají stejnou logiku jako ruční sbalení (přesměrované a sloučené vazby, „+N“). Klepnutí na „+N“ u uzlu omezeného zoomem přiblíží plochu.
- Výjimky: vybraný uzel, kliknutý výsledek hledání a shody filtru jsou vidět v každé úrovni (i s cestou k nim). Leží-li ve ručně sbalené větvi, sbalený uzel zůstane neztlumený a dostane odznak počtu shod: lupa = shody hledání, trychtýř = shody filtru. Odznak je jen při aktivním filtru nebo neprázdném hledání (vybraný uzel se nepočítá); klik rozbalí větev a vystředí první shodu.
- Vystředění uzlu (rejstřík, hledání, zvoneček) rozbalí ručně sbalené předky a přiblíží na plný detail.
- Úroveň je vidět u ovládání zoomu, vypíná se v menu „⋯“ (volba se pamatuje v prohlížeči).
- Tlačítko **Zoom 80 %** (u ovládání zoomu a v „⋯“) nastaví zoom přesně na 80 % a vystředí plochu na střed všech uzlů mimo koš. Vystředění, Zoom 80 % i úvodní zobrazení počítají se základními rozměry uzlů (×1), takže výsledek nezávisí na výchozím přiblížení.

### Zvětšování uzlů při oddálení (kompenzace zoomu)
- Uzly viditelné v aktuální úrovni se při oddálení zvětšují kolem svého středu (pozice v datech se nemění), aby měl název projektu na obrazovce aspoň ~14 px, název úkolu ~12 px a ikona ~16 px.
- Stropy: Přehled – projekty ×3 (uzly bez rodiče ×1,6); Projekty a úkoly – projekty ×2, úkoly a milníky ×1,6; Vše – ×1.
- Navíc dynamický strop proti překrývání: uzly se zvětší jen tak, aby se nepřekryly (mezera 60 px plochy v Přehledu, 16 px ve Střední úrovni). Při výchozím rozložení (podúkol 70 px vedle rodiče, sourozenci 16 px pod sebou) to ve Střední úrovni znamená zhruba ×1,1 pro projekty a ×1,4 pro úkoly.
- Faktor se kvantuje po 0,1 a mění se jen při změně kroku; přechod je plynulý (150 ms), při `prefers-reduced-motion` bez animace.
- Vazby se uchycují na zvětšený obrys. Vypíná se v „⋯“ → „Zvětšovat uzly při oddálení“ (pamatuje se v prohlížeči); bez automatického detailu se řídí jen zoomem.

### Vyhledávání
- Notebook: pole v horní liště, **Ctrl+F** nebo **/**. Telefon: lupa otevře pole přes celou lištu.
- Hledá v názvech, štítcích, poznámkách a checklistu bez ohledu na diakritiku a velikost písmen; uzly v koši ne.
- Výsledky (max. 50): shoda v názvu před ostatními, u každého projekt, stav, termín a kde se shoda našla. Šipky, Enter, Esc.

### Filtry
- **Zobrazit:** Všechny úkoly, Pouze aktivní, Po termínu, Dokončené, Čekající, Na dnešek, Na příštích 7 dní (dnes až dnes + 7 kalendářních dní).
- **Projekt, priorita, štítek:** více hodnot; všechny volby platí současně.
- Platí pro úkoly a podúkoly; milníky jen v časových volbách. Sdílený uzel patří do všech svých projektů.
- Mapa: ostatní uzly se výrazně ztlumí, cesta ke shodám zůstane vidět. Rejstřík: jen shody a jejich předci, s počtem nahoře.
- Lišta nad plochou ukazuje aktivní filtr a tlačítko **Zrušit filtr**. Filtr se neukládá, po obnovení stránky je vypnutý.

### Zvoneček
- Odznak s počtem položek: červený, je-li aspoň jedna červená položka, jinak oranžový.
- Skupiny: **Po termínu** (s počtem kalendářních dní, např. „9 dní po termínu“), **Termín dnes** („Milník dnes“ u milníku), **Blíží se** (1–3 pracovní dny), **Kolize termínů**.
- Hlášky kolizí vždy uvádějí oba uzly a obě data (deadline u projektu, termín u úkolu, datum u milníku). Stejné texty jsou v ⚠ na uzlu, v detailu i v oznámení; všechny jsou v `src/model/messages.ts`. Bez hotových, zrušených, smazaných uzlů a uplynulých milníků.
- Řazení podle termínu, při shodě podle priority. Klik vystředí uzel a otevře detail. Přepočítá se při změně dat a o půlnoci.
- Jen v otevřené aplikaci, žádné systémové notifikace.

## Výběr více uzlů a hromadné akce
- **Výběr:** Ctrl + klik (Mac: Cmd) přidá / odebere uzel; Shift + tažení po prázdné ploše vybere obdélníkem (s Ctrl přidá k výběru); Ctrl+A vybere všechny viditelné uzly; Esc nebo klik na prázdnou plochu výběr zruší. Na telefonu „⋯“ → **Vybrat více** (klepnutí přidává / odebírá, lišta „Vybráno: N · Hotovo“).
- **Přesun:** tažení kteréhokoli vybraného uzlu posune celý výběr se zachováním vzájemných pozic a přichycením k mřížce (jeden krok Zpět). Šipky posunou výběr o krok mřížky, Shift + šipka o 5 kroků. Zamčené uzly (fáze 5) zůstanou na místě.
- **Smazání:** Delete s potvrzením „Smazat N uzlů?“ – v koši jedna položka, jeden krok Zpět.
- **Panel a kontextová nabídka** nad výběrem: Stav, Priorita, Označit jako hotové, Smazat. Stav a priorita se týkají jen úkolů; projekty a milníky se přeskočí a aplikace řekne kolik.

## Komfort ovládání (fáze 5)

### Zamykání pozic
- **Globální zámek** (zámek v horní liště, Shift+P): žádný uzel nejde přesunout tažením; posun plochy, výběr, nabídky a vazby fungují. Pamatuje se v prohlížeči; výchozí stav je na dotykovém zařízení zapnuto, na notebooku vypnuto.
- **Zámek uzlu** (nabídka uzlu, hromadné akce, klávesa P) se ukládá do `positionLocked`; uzel má špendlík. Zamčené uzly se nepřesunou tažením, šipkami, hromadným přesunem ani uspořádáním.
- Pokus o přesun zamčeného uzlu ukáže krátké oznámení (u globálního zámku jednou za sezení s tlačítkem „Odemknout“).

### Uspořádat větev
- Nabídka uzlu („Uspořádat větev doprava / dolů“), hromadné akce, klávesa **L** (poslední směr). Kořen zůstane na místě.
- Knihovna `@dagrejs/dagre` (součást buildu); větve nad 300 uzlů se počítají ve Web Workeru.
- Základní rozměry uzlů (×1), rozestupy bez překryvů. Zamčený uzel zůstane a jeho podvětev se uspořádá kolem něj. Sdílený uzel se umístí jen tehdy, když jsou všichni jeho rodiče ve větvi. Sbalená podvětev je jeden uzel.
- Překrývala-li by se větev s okolím, posune se celá uspořádaná část (okolí se nehýbe) a aplikace to oznámí. Přesun je animovaný, jeden krok Zpět a jedno uložení.

### Barevné uzly podle projektu (v1.2.0)
Volba v „⋯“ → **Barevné uzly podle projektu**. Výchozí stav je vypnuto (na notebooku i telefonu); volba se pamatuje jen v prohlížeči (`localStorage`, klíč `mapa-tint-nodes`, v testovací verzi `mapa-test-tint-nodes`) a neukládá se do dokumentu ani souboru.

- Úkoly, podúkoly a milníky dostanou pozadí v barvě svého projektu: světlý režim 15 %, tmavý 24 % (rámeček 40 % / 45 %). Projekty se nemění.
- Projekt uzlu = nejbližší předek typu projekt (stejně jako barva hierarchické spojnice). Sdílený uzel se zbarví jen tehdy, když všechny jeho cesty vedou do stejného projektu, jinak zůstane neutrální; jeho rámeček (černý / vlastní) se nemění. Uzel bez projektu je neutrální.
- Hotové a zrušené zůstávají potlačené (šedé, přeškrtnuté) s nádechem barvy 3 % / 2 %.
- Implementace: `projectTints()` v `src/model/tint.ts` (O(uzly + vazby), jednou na změnu dokumentu) → CSS proměnná `--node-tint` a třída `has-tint` na uzlu; zapnutí je třída `tint-nodes` na `<html>` (`src/styles/tint.css`), takže přepnutí nepřekresluje uzly přes React.
- Kontrast textu na podbarveném uzlu (WCAG AA 4,5 : 1 pro všech 20 barev ve světlém i tmavém režimu) hlídá `tests/contrast.test.ts`, hodnoty čte přímo z CSS.

### Minimapa a kruhový ovladač
- **Minimapa** (vpravo dole, přepínač v „⋯“): kreslí se přes `<canvas>`, uzly v barvách projektů, projekty výrazněji, ztlumení filtrem, obdélník výřezu; klik / tažení posune plochu. Vždy ukazuje všechny projekty. Výchozí: notebook zapnuto, telefon vypnuto.
- **Kruhový ovladač** (jen dotyková zařízení, výchozí vpravo dole, strana a zapnutí v „⋯“): klepnutí na šipku = posun o třetinu obrazovky, tažení palcem = plynulý posun všemi směry, střed = vystředit vybraný uzel (jinak střed projektů). Na telefonu jsou ovladač a minimapa na opačných stranách nad lištou zoomu; při otevřeném spodním panelu se schovají.

### Nápověda, O aplikaci, uvítání
- **Nápověda** (klávesa **?**, „⋯“): zkratky, gesta, barvy termínů, ikony a čáry vazeb.
- **O aplikaci** („⋯“): verze, datum sestavení, stav trvalého úložiště, kontrola aktualizace.
- Po vytvoření hesla se jednou ukáže krátké uvítání (OneDrive, heslo nejde obnovit, nápověda pod „?“).
- Animace jsou sjednocené na 120–200 ms (`src/components/common/motion.ts`), vše respektuje `prefers-reduced-motion`.

## Výkon (1 000 uzlů)

Vývojový nástroj – **není součástí nasazení** (`scripts/perf/`, výstup v `scripts/perf/out/` je v `.gitignore`, `puppeteer-core` jen v devDependencies):

```bash
npm run perf:generate   # zašifrovaný testovací soubor s 1 000 uzly (heslo v scripts/perf/generate.ts)
npm run perf:measure    # produkční build + měření v Chrome: emulace Androidu, CPU 4× zpomalené
```

Výsledky (Android 393×851, CPU 4× zpomalené, 1 000 uzlů, 15 projektů, hloubka 5, 1 145 vazeb):

| Akce | Výsledek |
| --- | --- |
| Načtení a dešifrování souboru | ≈ 2,4–2,6 s (většinu tvoří záměrně pomalé odvození klíče z hesla) |
| Posun plochy | ≈ 48 snímků/s |
| Zoom kolečkem přes všechny úrovně | ≈ 58 snímků/s |
| Přechod úrovně detailu | 110–175 ms |
| Sbalení větve (55 uzlů) | ≈ 180 ms |
| Vyhledávání (od posledního znaku k výsledkům) | ≈ 300–370 ms (z toho 150 ms záměrná pauza po dopsání) |
| Filtr | ≈ 180–350 ms |
| Uložení do souboru (728 kB) | ≈ 200–280 ms |

## Spuštění

Je potřeba Node.js 20 nebo novější.

```bash
npm install
npm run dev        # vývojový server na http://localhost:5173
npm run dev:test   # testovací verze na http://localhost:5174 (oddělené úložiště, označení)
npm test           # testy logiky (Vitest)
npm run build      # produkční build do dist/
npm run build:test # testovací build do dist-test/
npm run preview    # náhled buildu na http://localhost:4173 (včetně CSP a service workeru)
```

Ve vývojovém režimu (`npm run dev`) je CSP i service worker vypnutý. Offline režim a CSP ověřujte na `npm run preview` nebo na nasazené verzi.

## Nasazení na GitHub Pages

1. Nahrajte repozitář na GitHub (větev `main`).
2. V **Settings → Pages** zvolte **Source: GitHub Actions**.
3. Každý push do `main` spustí `.github/workflows/deploy.yml`: testy, build a nasazení.

Cesta `base` se nastaví automaticky:

| Situace | base |
| --- | --- |
| repozitář `uzivatel.github.io` | `/` |
| jiný repozitář, např. `mapa` | `/mapa/` |
| vlastní doména | nastavte proměnnou repozitáře `VITE_BASE` = `/` (Settings → Secrets and variables → Actions → Variables) |

### Aplikace musí běžet na vlastním originu

IndexedDB, service worker i oprávnění prohlížeče patří **originu** (schéma + doména + port), ne cestě. Všechny stránky na `uzivatel.github.io/*` sdílejí jeden origin. Jiná aplikace na `uzivatel.github.io/jina-aplikace/` by tak mohla číst a přepisovat IndexedDB této aplikace (i když jen šifrovaná data) a také registrovat service worker.

Nasaďte proto aplikaci na origin, kde nic jiného neběží:

- **samostatný GitHub účet nebo organizace** jen pro tuto aplikaci (např. repozitář `mapa-xyz.github.io`), nebo
- **vlastní doménu / subdoménu** (např. `mapa.example.cz`) nastavenou v GitHub Pages.

Pokud už na originu běží jiné stránky, berte to jako bezpečnostní riziko.

### Diagnostika ukládání a otevírání

Aplikace zapisuje do konzole prohlížeče nenápadné záznamy s předponou `[mapa]` – jen názvy kroků (klik, výběr souboru, oprávnění, šifrování, zápis, hotovo / zrušeno / chyba), nikdy obsah mapy ani heslo. Když ukládání na některém počítači nefunguje: F12 → **Console** → v nabídce úrovní zapněte **Verbose**, zopakujte akci a pošlete řádky začínající `[mapa]`. Poslední řádek ukáže, kde se operace zastavila.

Pojistky (v1.0.1): zámek ukládání / otevírání je v `uiStore.fileOp` (`src/app/fileOps.ts`); klik během běžící operace ukáže oznámení; po 60 s (mimo dobu dialogů) se zámek uvolní a aplikace nabídne stažení; zaseknutý nebo zásadami zakázaný přímý přístup k souborům se pro sezení vypne a ukládá se stažením.

### Návrat k předchozí verzi

Každá vydaná verze má tag (`v1.0.0`, `v1.0.1`…, přehled v `CHANGELOG.md`).

**A) Rychle nasadit starší verzi (doporučeno)** – nic se nemaže, větev `main` zůstává:
1. Na GitHubu otevřete repozitář → záložka **Actions** → vlevo **Nasazení na GitHub Pages**.
2. Vpravo **Run workflow** → větev nechte `main` → do pole **Tag nebo commit k nasazení** napište např. `v1.0.1` → **Run workflow**.
3. Počkejte na zelenou fajfku (cca 1–2 minuty).
4. Uživatelům se starší verze načte **při dalším otevření aplikace** (případně po obnovení stránky; otevřená aplikace ukáže lištu „Je k dispozici nová verze“ a zamknutá se obnoví sama). Kontrola: „⋯“ → O aplikaci → číslo verze.

Pozor: další push do `main` nasadí zase nejnovější verzi. Pokud má starší verze zůstat, použijte i postup B.

**B) Vrátit změny v kódu (trvale)**:
```bash
git revert --no-edit <commit-opravy>   # nebo rozsah: git revert --no-edit v1.0.0..main
git push
```
Push do `main` automaticky nasadí vrácený stav.

Stejně se vrací i testovací verze (v repozitáři `mmfiser-test/MIND-MAP`).

**Bezpečnost dat při návratu:** verze se stejnou `SCHEMA_VERSION` čtou navzájem stejné soubory (v1.0.0, v1.0.1 i v1.1.0 mají schéma 4). Návrat z v1.1.0 na v1.0.x je bezpečný: verze databáze se v1.1.0 nezměnila a zálohy před aktualizací starší verze jen ignoruje. Kdyby novější verze zvýšila schéma, starší verze její soubory neotevře a ukáže „Soubor je z novější verze aplikace“ – data v souboru se tím nepoškodí.

## Testovací verze

| | Ostrá verze | Testovací verze |
| --- | --- | --- |
| Adresa | https://mmfiser.github.io/MIND-MAP/ | https://mmfiser-test.github.io/MIND-MAP/ |
| Repozitář | `mmfiser/MIND-MAP` | `mmfiser-test/MIND-MAP` |
| Nasazuje se z | větve `main` (nebo ručně z tagu) | větve `test` (nebo ručně z libovolného ref) |
| Sestavení | `npm run build` | `VITE_APP_ENV=test npm run build` |

Testovací verze je **stejný kód**, sestavený s `VITE_APP_ENV=test`. Slouží k ověření změn dřív, než se dostanou k uživatelům. Návod pro testery je v [TESTOVANI.md](TESTOVANI.md).

### Izolace od ostré verze

1. **Jiný origin** – testovací verze běží pod jinou organizací (`mmfiser-test.github.io`), takže prohlížeč sám odděluje IndexedDB, localStorage, service worker i oprávnění k souborům.
2. **Jiné názvy všeho, co aplikace ukládá** (druhá vrstva, kdyby testovací verze někdy běžela na stejném originu):

   | | Ostrá | Testovací |
   | --- | --- | --- |
   | databáze IndexedDB | `mapa-projektu` | `mapa-projektu-test` |
   | klíče localStorage | `mapa-…` | `mapa-test-…` |
   | formát trezoru | `mapa-vault` | `mapa-vault-test` |
   | formát souboru | `mapa-encrypted` | `mapa-encrypted-test` |
   | přípona souboru | `.mapa`, `.mapa.txt` | `.mapa-test.txt` |
   | mezipaměti service workeru | `workbox-precache-…` | `mapa-test-precache-…` |

   Všechny názvy jsou jen v `src/env.ts`. Test (`tests/env.test.ts`) hlídá, že nikde jinde v kódu nejsou napsané natvrdo a že localStorage používá jen `src/lib/prefs.ts`.
3. **Kontrola při startu** (`src/envGuard.ts`): testovací build se nespustí, pokud by měl kterýkoli ostrý název nebo běžel na ostré adrese (a ostrý build se nespustí na testovací adrese). Aplikace v tom případě neotevře databázi ani nesáhne na localStorage. Databáze má navíc vlastní pojistku přímo při vytvoření.
4. **Service worker**: každá verze má vlastní obor (`/MIND-MAP/` na svém originu) a vlastní názvy mezipamětí, takže jedna nezachytí stránky ani nesmaže mezipaměť druhé.
5. **Workflow**: prostředí se určuje podle organizace (`mmfiser-test` = test), ne podle ručně nastavené proměnné. Ostrý repozitář odmítne nasadit testovací build, testovací repozitář ostrý. Po buildu se kontroluje, že `index.html` je (resp. není) označený `[TEST]`.

**Označení testovací verze:** stálý pruh „TESTOVACÍ VERZE – nepracujte zde se skutečnými daty“, oranžový akcent, titulek „[TEST] Mapa projektů“, v „⋯“ → O aplikaci prostředí a verze `X.Y.Z-test`.

**Soubory:**
- testovací verze ukládá `*.mapa-test.txt` s formátem `mapa-encrypted-test` a do jiných souborů zapisovat odmítne;
- soubor z ostré verze otevře **jen jako kopii**: nezapamatuje si ho a „Uložit“ vždy vybere nový testovací soubor (ostrý soubor nikdy nepřepíše);
- ostrá verze testovací soubor odmítne hláškou „Tento soubor pochází z testovací verze aplikace“.

### Nasazení do testu

Testovací repozitář dostává jen větev `test` (push z počítače, žádné tokeny ani tajné klíče):

```bash
git remote add test https://github.com/mmfiser-test/MIND-MAP.git   # jen poprvé
git push --force test <vetev-se-zmenou>:test
```

Workflow v testovacím repozitáři spustí testy, testovací build a nasazení (cca 1–2 minuty). Starší stav do testu: Actions → **Run workflow** → pole „Tag nebo commit“.

### Jak vydat novou verzi (ostrá verze)

1. Změny se dělají ve vlastní větvi (např. `feature/…`, `fix/…`); `npm test` a `npm run build` musí projít.
2. **Nasazení do testu** (viz výše) a ověření podle [TESTOVANI.md](TESTOVANI.md).
3. **Po schválení:** zvýšit verzi v `package.json` (`npm version X.Y.Z --no-git-tag-version`; oprava = poslední číslo, nové funkce = prostřední), doplnit `CHANGELOG.md` (česky – z něj se uživatelům ukazuje „Co je nového“).
   - Části jen pro správce (testovací verze, postup vydávání, technické poznámky) dejte mezi `<!-- interní -->` a `<!-- /interní -->` – v aplikaci se nezobrazí.
   - Verze bez změn pro uživatele (technické úpravy, interní funkce) označte řádkem `<!-- bez oznámení -->` hned pod nadpisem verze – po aktualizaci se pak uživatelům neukáže oznámení „Aplikace byla aktualizována“. Oznámení se ukáže, jen když aspoň jedna verze od poslední, kterou uživatel měl, má text pro uživatele.
4. Sloučit do `main` a pushnout – workflow nasadí ostrou verzi.
5. Ověřit verzi na https://mmfiser.github.io/MIND-MAP/ („⋯“ → O aplikaci) a označit commit tagem: `git tag -a vX.Y.Z -m "…"` a `git push origin vX.Y.Z`.
6. Uživatelé dostanou novou verzi při dalším otevření (zamknutá aplikace se obnoví sama, při práci se ukáže lišta „Je k dispozici nová verze“). Po aktualizaci se jim **jednou** ukáže „Aplikace byla aktualizována na verzi X“ s tlačítkem „Co je nového“ (jen u verzí se změnami pro uživatele, viz bod 3).

### Zálohy před aktualizací

Při prvním spuštění nové verze (ještě před odemčením) a před každou migrací dat se zašifrovaný trezor zkopíruje tak, jak je, jako záloha s verzí aplikace a datem. Drží se poslední 3. Zálohy jsou v „⋯“ → O aplikaci → **Zálohy před aktualizací**:
- **Obnovit** – porovnání (datum, zařízení, počet uzlů, verze) a potvrzení; současný stav se předtím uloží jako další záloha;
- **Stáhnout jako soubor** – šifrovaný soubor mapy (stejné heslo); aplikace řekne, od které verze ho jde otevřít (schéma 4 = v1.0.0 a novější).

Zálohy jsou ve stejné tabulce IndexedDB jako trezor (`backup:…`), **verze databáze se nemění** – starší verze aplikace databázi dál otevře a zálohy jen ignoruje.

Když migrace dat v prohlížeči selže, data se nezmění: aplikace zůstane na zamykací obrazovce, ohlásí chybu a nabídne **Stáhnout původní data jako soubor**.

### Pravidla pro `SCHEMA_VERSION`

- Zvyšovat **jen když je to nutné** (změna struktury dat, kterou starší verze nepřečte správně). Nové volitelné údaje, které starší verze ignoruje, zvýšení nepotřebují.
- Každé zvýšení musí mít:
  1. migraci v `src/model/migrations.ts`,
  2. **test migrace na skutečném souboru předchozí verze** (uložit soubor z předchozí verze aplikace do `tests/fixtures/` a otevřít ho v testu),
  3. řádek v `SCHEMA_INTRODUCED_IN` (`src/storage/backups.ts`),
  4. zápis v `CHANGELOG.md` s upozorněním: **„Soubory uložené touto verzí starší verze aplikace neotevře.“**
- Návrat na starší verzi pak znamená, že novější soubory neotevře (data se nepoškodí); k dispozici jsou zálohy před aktualizací.

## Formát souboru `.mapa`

Soubor je JSON obálka s nešifrovanou hlavičkou a šifrovaným obsahem:

```json
{
 "format": "mapa-encrypted",
 "version": 1,
 "kdf": { "name": "PBKDF2", "hash": "SHA-256", "iterations": 600000 },
 "cipher": { "name": "AES-GCM", "keyLength": 256, "tagLength": 128 },
 "salt": "<base64, 16 B>",
 "iv": "<base64, 12 B>",
 "ciphertext": "<base64>"
}
```

- **Šifrovaný obsah** je celý `MapDocument` (`meta`, `nodes`, `edges`, typy jsou v `src/model/types.ts`). V `meta` je `schemaVersion`, `docId`, `revision`, `updatedAt` a `deviceName`. Nic z toho není v hlavičce.
- **Hlavička slouží jako AAD** (additional authenticated data) pro AES-GCM. Jakákoli změna hlavičky nebo obsahu způsobí selhání dešifrování.
- **Klíč** se odvozuje z hesla přes PBKDF2-SHA-256 se 600 000 iteracemi. Sůl souboru se pamatuje, takže při dalších uloženích se mění jen IV (nový náhodný při každém zápisu) a klíč se neodvozuje znovu.
- **Na Androidu** se soubor ukládá jako `<název>.mapa.txt` s MIME `text/plain`, aby ho OneDrive a výběr souborů bez potíží přijaly. Obsah je stejný a aplikace otevře obě přípony.
- **Testovací verze** používá formát `"mapa-encrypted-test"` a příponu `.mapa-test.txt` (viz Testovací verze).
- **Lokální kopie v IndexedDB** používá stejný formát obálky s `"format": "mapa-vault"`. Je to jeden záznam s celým dokumentem a s vlastní solí.

### Verze a konflikty

`meta.revision` se zvyšuje s každým uložením do souboru. Prohlížeč si v nastavení pamatuje `baseRevision`, tj. revizi souboru, ze které pracovní kopie vychází, a příznak neuložených změn.

| Při otevření souboru | Výsledek |
| --- | --- |
| soubor je novější, lokálně nic neuloženého | načte se bez dotazu |
| soubor je novější a zároveň jsou lokální změny | dialog konfliktu (datum, čas, zařízení obou verzí) |
| soubor je starší než pracovní kopie | dialog konfliktu |
| soubor patří k jiné mapě (`docId`) | varování „jiná mapa“ |

Na notebooku se před přepsáním souboru (Uložit) zkontroluje, zda ho mezitím neuložilo jiné zařízení. Po otevření souboru se maže historie Zpět/Znovu.

## Bezpečnostní poznámky

- **Žádná síť.** Aplikace nedělá žádné síťové požadavky kromě načtení vlastních souborů. CSP (jen v produkčním buildu) má `connect-src 'self'` a `script-src 'self'` bez inline skriptů. Service worker se registruje externím `registerSW.js`.
- **Výjimka `style-src 'unsafe-inline'`** je nutná kvůli inline stylům, kterými React Flow pozicuje uzly. Skripty inline nejsou povolené.
- **`frame-ancestors` nejde nastavit** přes `<meta>` a GitHub Pages neumožňuje vlastní HTTP hlavičky. Ochrana proti vložení do iframe tedy chybí. Data jsou ale vždy za heslem.
- **Heslo se nikam neukládá.** Po zadání se importuje jako nevyexportovatelný `CryptoKey` (PBKDF2) a odvozené AES klíče se drží jen v paměti. „Zamknout“ nebo zavření stránky je zahodí. Zapomenuté heslo znamená ztracená data.
- **Uživatelská data se ukládají jen šifrovaně** (IndexedDB i soubor). Nešifrovaná jsou jen nastavení: název zařízení, téma, mřížka, viewport, název souboru, revize a sůl souboru.
- **Trvalé úložiště:** aplikace žádá `navigator.storage.persist()`. Výsledek je vidět v Nastavení. Bez něj může prohlížeč při nedostatku místa data smazat, proto pravidelně ukládejte do souboru.
- **Upozornění na neuložené změny:** hlavním signálem je oranžová tečka u tlačítka Uložit. `beforeunload` je jen doplněk, protože na Androidu často nefunguje.
- **Žádná instalace:** aplikace nemá manifest (`manifest-src 'none'`) a nenabízí instalaci. Service worker slouží jen jako offline mezipaměť souborů aplikace. Nová verze se použije při dalším načtení stránky.

## Struktura

```
src/model/       čisté funkce: typy, hierarchie, vazby, viditelnost a úroveň detailu, kolize termínů,
                 hledání, filtry, zvoneček, hromadné akce, zámky, uspořádání (dagre), minimapa, ovladač, texty, migrace
src/crypto/      obálka AES-GCM + PBKDF2, klíče sezení
src/storage/     IndexedDB (Dexie), šifrovaný trezor, autosave, soubory (výběr souboru / sdílení / stažení)
src/store/       Zustand – dokument + Zpět/Znovu, stav rozhraní
src/app/         akce (uzly, vazby, výběr, zámky, uspořádání + Web Worker), životní cyklus, soubory, aktualizace
src/components/  plocha (React Flow, minimapa, ovladač), lišta, rejstřík, detail, dialogy (nápověda, o aplikaci)
tests/           Vitest – model, šifrování, migrace, verze, texty, kontrast barev
scripts/perf/    vývojový výkonový test (není součástí nasazení)
```

## Klávesové zkratky

Zkratky nereagují při psaní do textových polí. Přehled je i v aplikaci pod „?“.

| Klávesa | Akce |
| --- | --- |
| Tab | nový podúkol |
| Enter | nový sourozenec |
| Delete | smazat vybrané (do koše, s potvrzením) |
| Mezerník | sbalit / rozbalit větev vybraného uzlu |
| F | vystředit vybraný uzel |
| L | uspořádat větev (poslední zvolený směr) |
| P | zamknout / odemknout pozici vybraných uzlů |
| Shift+P | globální zámek pozic |
| Šipky (Shift = větší krok) | posun vybraných uzlů |
| Ctrl+klik / Shift+tažení / Ctrl+A | výběr více uzlů |
| Ctrl+F nebo / | hledat |
| Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z | zpět / znovu |
| Ctrl+S / Ctrl+Shift+S | uložit / uložit jako |
| Esc | zrušit výběr, režim Propojit, zavřít nabídku či dialog |
| ? | nápověda |
