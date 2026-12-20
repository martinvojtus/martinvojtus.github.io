# Dobro vs. Zlo

Statický 3D prototyp nočnej mestskej hry pre GitHub Pages (`https://martinvojtus.github.io`).

Otvor `index.html` cez Pages alebo lokálny static server. Three.js je vo `vendor/`, beh nevyžaduje build.

## Ovládanie

- Mobil: ľavý joystick, pravá strana otáča kameru, ÚDER / ŠPRINT, ZOBRAŤ len v lúči
- PC: WASD alebo šípky, myš alebo Q/C kamera, Space úder, Shift šprint, E zobrať, M mapa
- Gamepad: ľavá páčka pohyb, pravá kamera, A úder, B šprint, X mapa

Jazyk SK | EN je len na úvodnej obrazovke. Zvuk sa odomkne prvým ťuknutím a dá sa stlmiť tlačidlom 🔊/🔇.

Kolo trvá 3 minúty. Body dávajú len dokončené misijné lúče (+10) a KO súpera (+5).

Architektúra je rozdelená na stav (`js/state.js`), vstup (`js/input.js`) a simuláciu (`js/sim.js`), aby sa neskôr dal doplniť multiplayer a prihlásenie.
