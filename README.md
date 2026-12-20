# Dobro vs. Zlo

Statický 3D prototyp nočnej arény pre GitHub Pages (`https://martinvojtus.github.io`).

Otvor `index.html` cez Pages alebo lokálny static server. Three.js je vo `vendor/`, beh nevyžaduje build.

## Režimy

- **Vlajky (CTF):** 4v4, ukradni súperovu vlajku a vráť ju na vlastný podstavec. Prvý na 3 alebo vyšší stav po 3:00.
- **Eliminácia (TDM):** 4v4, prvý tím na 20 KO alebo viac zásahov po 3:00.

## Ovládanie

- Mobil: ľavý joystick, pravá strana otáča kameru (yaw + jemný pitch), drž STREĽBA a ťahaj pre súčasné mierenie, AUTO je predvolene zapnuté, ŠPRINT
- PC: WASD alebo šípky, myš alebo Q/E kamera, klik alebo Space streľba s 3D asistenciou, Shift šprint
- Gamepad: ľavá páčka pohyb, pravá kamera, RT/A streľba, B šprint

Aréna má odrazové mostíky, zrýchľovacie pásy, červie diery a preťaženie na vyvýšených ochozoch. Radar v rohu je len na čítanie.

Jazyk SK | EN je na úvodnej obrazovke. Zvuk sa odomkne prvým ťuknutím a dá sa stlmiť tlačidlom 🔊/🔇.

Architektúra je rozdelená na stav (`js/state.js`), vstup (`js/input.js`) a simuláciu (`js/sim.js`), aby sa neskôr dal doplniť multiplayer a prihlásenie.
