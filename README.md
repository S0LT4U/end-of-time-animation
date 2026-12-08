# A walk to the end of time

An unofficial fan animation that follows a 13-minute interview clip about the far future of the universe.
The sound comes from the embedded YouTube player; the visuals are timed from the transcript and move
with the loudness of the voices.

- Live page (3D, React Three Fiber): https://s0lt4u.github.io/end-of-time-animation/
- Earlier 2D canvas version: https://s0lt4u.github.io/end-of-time-animation/classic/

## Credits

The conversation is between physicist **Brian Greene** and host **Steven Bartlett**, from
**The Diary Of A CEO**. Every idea in it is theirs, and the tower metaphor comes from Greene's
book *Until the End of Time*. This project is not affiliated with either of them.

- Original clip: https://www.youtube.com/watch?v=hhhp8UYyDSQ
- Full episode: https://youtu.be/Qifsxitq_q4
- The Diary Of A CEO: https://www.youtube.com/TheDiaryOfACEO
- World Science Festival: https://www.worldsciencefestival.com

## Working on it

`npm install`, then `npm run dev` for a local server or `npm run build` to rebuild `docs/`, which is what GitHub Pages serves.
Source is in `src/`: `scenes.jsx` (the 3D stations), `hud.js` (flat overlay), `data.js` (timing and captions), `clock.js` (YouTube sync).
