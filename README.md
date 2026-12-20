# Dobro vs. Zlo

Statický 2D prototyp nočného labyrintu pre GitHub Pages (`https://martinvojtus.github.io`).

Otvor `index.html` cez Pages alebo lokálny static server. Beh je čisté HTML5 Canvas 2D, bez Three.js a bez buildu.

## Režimy

- **Vlajky (CTF):** 3v3, ukradni súperovu vlajku a vráť ju na vlastný podstavec. Prvý na 3 alebo vyšší stav po 3:00.
- **Eliminácia (TDM):** 3v3, prvý tím na 15 KO alebo viac zásahov po 3:00.

## Ovládanie

- Mobil: 4-smerový D-pad, STREĽBA (ťuknutie alebo držanie) a ŠPRINT
- PC: WASD alebo šípky, Space / J streľba, Shift / K šprint
- Gamepad: D-pad / ľavá páčka, A/RT streľba, B šprint

Pohyb aj streľba idú len hore / dole / vľavo / vpravo. Celá mapa je vždy viditeľná. Nepriestrelné steny zastavia strely, priestrelné mreže ich pustia. Páry červích dier A, B a C ťa okamžite prenesú na druhý koniec.

Jazyk SK | EN je na úvodnej obrazovke. Zvuk sa odomkne prvým ťuknutím a dá sa stlmiť tlačidlom 🔊/🔇.

Architektúra je rozdelená na stav (`js/state.js`), vstup (`js/input.js`) a simuláciu (`js/sim.js`), aby sa neskôr dal doplniť multiplayer a prihlásenie.
