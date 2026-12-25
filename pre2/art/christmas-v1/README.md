# VANOCE — vánoční noc v prvním levelu

Cheat **VANOCE** během hry nebo **Vánoční dobrodružství** v pauze aktivuje režim. Zapnutí mimo první level vrátí hráče do první úrovně. Dalším zadáním se obnoví původní režim; po obnovení stránky je výchozí původní hra. V prvním levelu hraje vlastní minutová instrumentální vánoční skladba Sound, s celestou, zvonky, klavírem a smyčci. Načítá se až po zapnutí režimu a respektuje ztlumení. Mimo první úroveň a po vypnutí Vánoc se vrací běžně zvolený soundtrack. ORAVA, VOLBY a VANOCE mají vzájemně výlučné postavy, MUSIC lze s Vánocemi kombinovat.

Příběh: během vánoční noci děda Mráz doručuje dárky dětem ve skalním údolí. Po cestě sbírá cukroví a ozdoby a hledá hvězdný klíč k závěrečné hostině. Obdarovávání je vedlejší úkol s počítadlem, ne podmínka bránící dokončení původního levelu.

- Hrdina: modrý kožich, čepice a dlouhý bílý vous. 16 póz pro běh, skákání, přikrčení, házení do tří směrů, překvapení a oslavu.
- Medvědi: děti v zimním oblečení. Kontakt s nimi neubírá zdraví. Dokud nedostanou dárek, následují dědu Mráze rychlostí přibližně 1,5 herní jednotky za tick, poblíž si kleknou a prosí bublinou DÁREK?. Zastaví před jámou či neprůchodnou stěnou. Na jejich hlavách lze stát a znovu vyskočit; dítě se při tom nezraní. Výška opory odpovídá stojící nebo klečící póze. Při vypnutí režimu se původní řadič aktivních medvědů obnoví. Dárek je rozesměje, obejmou jej a během 28 herních ticků se rozplynou. Nespouští se původní animace porážky, odhození těla, kosti ani nárazový zvuk. Dítě dostane dárek pouze jednou; při restartu z checkpointu zůstává obdarované.
- Sob nahrazuje želví rodinu a zeleného čtyřnohého protivníka prvního levelu. Sněhulák nahrazuje kočkovitou šelmu a vylézajícího protivníka. Výskyt respektuje původní obtížnost; micinka je v EXPERT.
- Pavouci: všechny jejich animační fáze 318–329 se kreslí jako červené vánoční baňky. Pavučina 317 je zlatý zvonek; původní pohyb a závěsné vlákno jsou zachované. Mimo VANOCE se kreslí původní pavouci.
- Sběratelské předměty: dárky, perníčky, cukroví, hůlky, rolničky, baňky, punčocha a hvězda. Klíč má vánoční podobu, bonusový objekt podobu sněžítka. Původní třídy předmětů, skóre a průchody platí dál.
- Let: při začínajícím pádu se děda Mráz automaticky vznese. Bez směru drží výšku, nahoru stoupá a dolů klesá, šipky vlevo/vpravo ovládají vodorovný let. Stejná gesta fungují na telefonu. Lze házet i ve vzduchu. Let stále respektuje stěny, stropy a přistání; spodní hranice se bezpečně zastaví před propastí. Při vypnutí Vánoc se obnoví původní fyzika.
- Scéna: nové zimní pozadí s vesničkou, horami a polární září, chladnější původní terén, sněhové čepice, světýlka a sněžení. Původní geometrie a tajné bloky se nepřekreslují do nové mapy. Vánoční grafika funguje v HD i při původním rozlišení; SD podklad respektuje průhledné pixely původního terénu. Sníh používá deterministický výpočet a nespotřebovává herní RNG.
- SPACE / tap hází dárky; nahoru či dolů + útok mění směr. Zachována je možnost odkrývat bonusy pod semafory. Původní zbraň zůstává uložená pro ukončení Vánoc. Současně mohou létat nejvýše čtyři dárky a mají konečnou životnost.

## Podklady a ověření

`hero.png`, `cast.png`, `kneeling.png`, `items.png`, `background.png` vznikly vestavěným **image_gen**, přesná zadání jsou v `prompts.json`. Pixely se po generování neupravovaly. `inspect.py` pouze čte PNG a vytváří výřezy, konstantní měřítka, hashe a kontrolu alfa kanálu. `manifest.json` popisuje 42 snímků; dělicí čáry všech čtyř archů jsou bez výrazných pixelů. Kopie pro hru jsou v `dist/assets/christmas/`.

`tests/christmas.test.mjs` ověřuje opt-in a návrat, omezení na první úroveň, zachování zbraní, přátelské děti, jednorázové obdarování a zmizení, restart, směry dárků, omezenou populaci, skutečný bonus a hashe. Celkem projde 391 testů Prehistoriku.

`scripts/verify-christmas-browser.mjs` provedl skutečné ověření v místním Chromu: HD, SD, následování a klečení, opora na hlavě, skutečné vznášení nad terénem a řízení letu, načtení a opakování minutové skladby, radost a zmizení dítěte, bonus, přepínání s VOLBY/ORAVA, omezení na první úroveň, vypnutí po reloadu, mobilní pauza a tap pro hod dárkem. Bez chyb stránky. Zachycené obrázky v `review/` byly vizuálně prohlédnuté; `browser.json` zaznamenává výsledky. Testovací prohlížeč je ztlumený a zavírá se v `finally`. Safari ani fyzický telefon tímto ověřené nejsou.

Jde o místní změnu připravenou pro standardní společný image Remastered. Veřejné nasazení ani vydání se v tomto kroku neprovádělo.

Skladbu vytvořil Sound nástrojem generate_audio jako novou původní instrumentální hudbu, bez převzaté koledy. Originální WAV a soukromý pokračovací soubor jsou ponechané lokálně v music/, MP3 je export pro přehrání a AAC pro hru. Hashe a popis jsou v music/provenance.json. Ověřeno dekódování WAV/MP3/AAC, délka 60 s, špička −6,47 dBFS, RMS −24,61 dBFS, bez digitálního ticha a bez ořezu. Tento běh nepodporoval zvukový vstup pro poslech; hudební obsah není potvrzený poslechovou kontrolou.
