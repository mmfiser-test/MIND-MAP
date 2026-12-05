# Testovací verze Mapy projektů – návod pro testery

## Co je testovací verze

Testovací verze je zkušební kopie aplikace, kde si ověřujeme změny dřív, než je dostanou všichni uživatelé. Běží na **samostatné adrese**:

- **testovací verze:** https://mmfiser-test.github.io/MIND-MAP/
- ostrá verze (skutečná práce): https://mmfiser.github.io/MIND-MAP/

Obě verze mají úplně oddělená data. Co uděláte v testovací verzi, se v ostré verzi nikdy neobjeví – a naopak.

## Jak testovací verzi poznáte

- nahoře je stálý pruhovaný **oranžový pruh „TESTOVACÍ VERZE – nepracujte zde se skutečnými daty“**,
- tlačítka a zvýraznění jsou **oranžová** (v ostré verzi modrofialová),
- v názvu záložky prohlížeče je **„[TEST] Mapa projektů“**,
- v „⋯“ → **O aplikaci** je „Prostředí: Testovací verze“ a číslo verze končí na **„-test“** (např. 1.1.0-test),
- soubory, které uloží, končí na **`.mapa-test.txt`**.

Když žádný z těchto znaků nevidíte, jste v ostré verzi.

## Pravidla

1. **Skutečnou práci dělejte jen v ostré verzi.** Testovací verze se může kdykoli změnit, vrátit nebo vymazat.
2. **Do testovací verze si můžete otevřít KOPII skutečného souboru** – třeba když ověřujete, že nová verze vaši mapu správně načte a zobrazí. To je v pořádku:
   - testovací verze ostrý soubor otevře jen jako kopii a nikdy do něj nezapíše,
   - „Uložit“ v testovací verzi vždy vytvoří **nový** testovací soubor (`.mapa-test.txt`).
3. **Testovací soubory nikdy nepřenášejte zpět do ostré verze.** Změny udělané v testu se do skutečné mapy nepřenášejí – kdyby bylo potřeba, udělejte je znovu v ostré verzi. (Ostrá verze testovací soubor stejně odmítne otevřít.)
4. Testovací soubory ukládejte mimo složky se skutečnými mapami (např. do zvláštní složky „Test“) a po testování je smažte.
5. V testovací verzi si nastavte **jiné heslo** než v ostré. Zabráníte tím záměně.

## Jak hlásit chyby

Pošlete správci aplikace:

1. **co jste dělali** (kroky, jak chybu zopakovat),
2. **co se stalo** a **co jste čekali**,
3. **číslo verze** z „⋯“ → O aplikaci (např. 1.1.0-test, commit abc1234),
4. **zařízení a prohlížeč** (např. notebook, Chrome; telefon Android, Chrome),
5. **snímek obrazovky**, pokud je to možné,
6. u potíží s ukládáním nebo otevíráním souborů: F12 → záložka **Console** → v nabídce úrovní zapnout **Verbose** → zopakovat akci → zkopírovat řádky začínající `[mapa]` (neobsahují žádná vaše data).

Do hlášení nikdy nevkládejte heslo ani soubory se skutečnými daty.
