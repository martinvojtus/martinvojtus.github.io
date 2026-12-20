# Dobro vs. Zlo

Statický 3D prototyp nočnej arény pre GitHub Pages (`https://martinvojtus.github.io`).

Otvor `index.html` cez Pages alebo lokálny static server. Three.js je vo `vendor/`, beh nevyžaduje build.

## Režimy

- **Vlajky (CTF):** 4v4, ukradni súperovu vlajku a vráť ju na vlastný podstavec. Prvý na 3 alebo vyšší stav po 3:00.
- **Eliminácia (TDM):** 4v4, prvý tím na 20 KO alebo viac zásahov po 3:00.

## Ovládanie

- Mobil: ľavý joystick, pravá strana otáča kameru, drž STREĽBA pre zámok a dávku, AUTO zapne automatickú streľbu, ŠPRINT
- PC: WASD alebo šípky, myš alebo Q/E kamera, klik alebo Space streľba s jemnou asistenciou, Shift šprint, M mapa
- Gamepad: ľavá páčka pohyb, pravá kamera, RT/A streľba so zámkom, B šprint

Jazyk SK | EN je na úvodnej obrazovke. Zvuk sa odomkne prvým ťuknutím a dá sa stlmiť tlačidlom 🔊/🔇.

Architektúra je rozdelená na stav (`js/state.js`), vstup (`js/input.js`) a simuláciu (`js/sim.js`), aby sa neskôr dal doplniť multiplayer a prihlásenie.
