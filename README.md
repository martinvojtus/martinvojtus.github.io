# Dobro vs. Zlo

Statický prototyp nočnej mestskej hry pre GitHub Pages (`https://martinvojtus.github.io`).

Otvor `index.html` cez Pages alebo lokálny static server. Žiadny backend nie je potrebný.

## Ovládanie

- Mobil: joystick + Akcia / Šprint / Skok / Gadget
- PC: WASD alebo šípky, E/Space akcia, Shift šprint, F skok, R gadget
- Gamepad: ľavá páčka, A akcia, B šprint, Y skok, X gadget

Architektúra je rozdelená na stav (`js/state.js`), vstup (`js/input.js`) a simuláciu (`js/sim.js`), aby sa neskôr dal doplniť multiplayer a prihlásenie.
