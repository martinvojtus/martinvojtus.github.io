# Dobro vs. Zlo

Statický 3D prototyp nočnej mestskej hry pre GitHub Pages (`https://martinvojtus.github.io`).

Otvor `index.html` cez Pages alebo lokálny static server. Three.js je vo `vendor/`, beh nevyžaduje build.

## Ovládanie

- Mobil: ľavý joystick, pravá strana otáča kameru, Akcia / Šprint / Skok / Gadget
- PC: WASD alebo šípky, myš alebo Q/C kamera, E/Space akcia, Shift šprint, F skok, R gadget
- Gamepad: ľavá páčka pohyb, pravá kamera, A akcia, B šprint, Y skok, X gadget

Jazyk SK | EN je na úvodnej obrazovke aj v HUD. Zvuk sa odomkne prvým ťuknutím a dá sa stlmiť tlačidlom 🔊/🔇.

Architektúra je rozdelená na stav (`js/state.js`), vstup (`js/input.js`) a simuláciu (`js/sim.js`), aby sa neskôr dal doplniť multiplayer a prihlásenie.
