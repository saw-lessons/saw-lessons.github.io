/* This file holds two rolls. SongRoll (first) is the full one: any scale, rests, ties, sharps and flats, wobble lines, words that float by, taps and editing.
   SawRoll (at the end) is the course page's first version, kept so nothing that uses it breaks. New work: use SongRoll. */
/* roll.js: the rolling bar and the sheet music strip under it. One file, no other files needed.
   Any page can use it:

     const roll = new SongRoll(document.getElementById('roll'), {
       notes: SongRoll.tune('3 3 4 5 5 4 3 2:2', {home:62, scale:'major'}),
       home: 62, scale: 'major', beats: 16 });
     roll.at(beat)                 // draw it at this beat; call it on every frame while playing
     roll.set({notes, home, ...})  // change anything

   notes: [{t, d, m, v}]  t = start beat, d = length in beats, m = MIDI number, v = true for a wobble (vibrato)
   home:  MIDI number of note "1".   scale: 'major' | 'minor' | 'dorian'
   beats: length of the loop.        bar: beats in a bar (4)
   sheet, words: false turns the sheet music or the floating words off
   spelled: true writes do re mi and the letter under each note, right under its beat.   still: true stands still with the whole loop in view
   guide: SongRoll.guide(home, scale, beats, bar): while there are no notes, the scale rolls by instead, up and down, one note on every beat. Its numbers go in the beat marks
   mine: true, with both notes and a guide: the notes are the person's own. They roll in green over the scale, which goes grey, on the same beats
   saws: true draws a small saw under each note, with a glowing spot where that note sits on the blade. Low is near the handle, high is toward the tip. It is only rough
   onTap(index)  a block was tapped (-1 = empty space).   onScrub(beat)  dragged sideways while stopped
   A home note of 69 or more is written one octave lower, with a small 8 over the clef, as real sheet music does.
   Music signs are outlines from Bravura (SIL Open Font Licence, see fonts/LICENCES.txt). */
(() => {
const G = {"clef": "M15.04 -16.6Q15 -16.96 15.04 -17.08Q15.12 -17.2 15.28 -17.36Q18.6 -20.4 20.72 -24.2Q22.8 -28 22.88 -32.6Q22.88 -35.24 22.2 -37.68Q21.52 -40.08 20.28 -41.92Q19.8 -42.64 19.2 -43.24Q18.56 -43.88 18.2 -43.92Q17.76 -43.88 17 -43.28Q16.24 -42.68 15.6 -42Q13.4 -39.48 12.52 -36.12Q11.64 -32.76 11.68 -29.56Q11.68 -27.8 11.84 -26.04Q12.04 -24.28 12.24 -23Q12.32 -22.68 12.28 -22.48Q12.24 -22.32 11.88 -22.04Q7.36 -18.52 3.8 -14Q0.2 -9.48 0 -3.48Q0 1.92 3.6 5.92Q7.2 9.88 14.56 10.08Q15.28 10.08 16 10Q16.72 9.96 17.32 9.84Q17.64 9.76 17.76 9.8Q17.88 9.84 17.92 10.2Q18.32 12.28 18.64 14.52Q18.96 16.76 19 18.24Q18.84 22.52 16.72 23.76Q14.6 25 12.64 24.88Q11.04 24.84 10.24 24.48Q9.44 24.12 9.44 23.72Q9.44 23.52 9.72 23.36Q10.04 23.24 10.72 23.04Q11.72 22.8 12.52 21.88Q13.36 21 13.4 19.28Q13.4 17.6 12.4 16.4Q11.4 15.24 9.56 15.2Q7.52 15.24 6.4 16.56Q5.28 17.88 5.28 19.8Q5.2 21.92 6.8 24.04Q8.44 26.16 12.88 26.32Q15.12 26.44 17.84 24.88Q20.52 23.28 20.76 18.32Q20.72 16.52 20.36 14.12Q19.96 11.72 19.6 9.76Q19.52 9.44 19.64 9.32Q19.72 9.24 20.12 9.08Q23.2 7.84 25 5.4Q26.8 2.96 26.84 -0.44Q26.8 -4.4 24.24 -7.2Q21.68 -9.96 17.2 -10.08Q16.44 -10.04 16.28 -10.16Q16.08 -10.28 16.04 -10.8ZM18.8 -37.72Q19.8 -37.72 20.48 -36.92Q21.16 -36.08 21.2 -34.44Q21.08 -31.12 18.92 -28.4Q16.76 -25.72 14.24 -23.64Q14.04 -23.44 13.92 -23.52Q13.76 -23.56 13.72 -23.96Q13.6 -24.76 13.56 -25.72Q13.48 -26.68 13.48 -27.64Q13.6 -32.36 15.24 -35.04Q16.88 -37.68 18.8 -37.72ZM14.44 -10.48Q14.56 -9.96 14.44 -9.8Q14.36 -9.68 13.84 -9.52Q11.16 -8.56 9.64 -6.48Q8.08 -4.36 8.04 -1.76Q8.08 0.96 9.32 2.8Q10.56 4.6 12.64 5.32Q12.88 5.4 13.2 5.48Q13.48 5.56 13.72 5.56Q13.96 5.56 14.08 5.44Q14.2 5.32 14.2 5.12Q14.2 4.92 14 4.8Q13.84 4.68 13.6 4.6Q12.32 4.04 11.52 2.88Q10.76 1.72 10.72 0.32Q10.76 -1.4 11.8 -2.64Q12.88 -3.84 14.72 -4.36Q15.2 -4.48 15.32 -4.44Q15.48 -4.36 15.52 -4.04L17.52 7.88Q17.6 8.2 17.48 8.28Q17.4 8.36 16.96 8.44Q16.48 8.52 15.92 8.6Q15.32 8.64 14.72 8.64Q9.4 8.56 6.32 6Q3.28 3.44 3.2 -0.8Q3.12 -2.56 3.8 -4.92Q4.52 -7.24 6.92 -10.08Q8.72 -12.04 10.16 -13.36Q11.64 -14.64 13.04 -15.76Q13.32 -16 13.44 -15.96Q13.56 -15.92 13.6 -15.6ZM17.2 -4.12Q17.12 -4.48 17.2 -4.6Q17.28 -4.72 17.64 -4.68Q20.12 -4.4 21.8 -2.64Q23.48 -0.84 23.56 1.84Q23.52 3.76 22.52 5.2Q21.52 6.68 19.8 7.52Q19.44 7.72 19.32 7.68Q19.2 7.64 19.16 7.28Z", "whole": "M8.64 -5Q4.6 -4.96 2.32 -3.56Q0.04 -2.16 0 -0.08Q-0.04 2 1.88 3.48Q3.8 4.92 8.24 5Q13.08 4.96 15.04 3.52Q16.96 2.08 16.88 -0.08Q16.72 -2.24 14.16 -3.6Q11.6 -4.96 8.64 -5ZM4.44 -2.52Q4.8 -3.52 5.72 -3.84Q6.64 -4.16 7.6 -4.12Q9.72 -4 11.12 -2.36Q12.52 -0.68 12.56 1.24Q12.56 2.2 12.12 2.92Q11.72 3.64 10.72 3.92Q10.4 4 10.12 4.04Q9.8 4.08 9.48 4.08Q8.36 4.04 7.36 3.44Q6.36 2.88 5.72 2Q5.12 1.28 4.72 0.36Q4.32 -0.6 4.32 -1.56Q4.32 -2.04 4.44 -2.52Z", "half": "M3.88 5Q8.72 4.72 10.32 2.16Q11.92 -0.4 11.8 -1.68Q11.76 -3.24 10.68 -4.12Q9.6 -5 7.84 -5Q3.44 -4.76 1.68 -2.44Q-0.08 -0.12 0 1.68Q0.04 3.28 1.12 4.12Q2.2 5 3.88 5ZM3 3.48Q2.36 3.48 2 3.2Q1.6 2.92 1.4 2.56Q1.32 2.36 1.24 2.16Q1.16 1.96 1.16 1.76Q1.48 0.16 4.28 -1.52Q7.12 -3.24 8.84 -3.36Q9.4 -3.36 9.76 -3.12Q10.12 -2.88 10.32 -2.52Q10.4 -2.36 10.48 -2.16Q10.56 -1.96 10.56 -1.76Q10.28 -0.32 7.52 1.52Q4.72 3.32 3 3.48Z", "black": "M3.88 5Q6.72 4.92 9.16 2.92Q11.64 0.96 11.8 -1.68Q11.76 -3.24 10.72 -4.12Q9.64 -5 7.92 -5Q4.52 -4.92 2.32 -2.96Q0.08 -1 0 1.68Q0.04 3.24 1.12 4.12Q2.24 5 3.88 5Z", "flag8u": "M9.52 31.6Q9.6 31.44 10.04 29.32Q10.48 27.16 10.56 24.68Q10.52 20.92 9.2 17.44Q7.92 13.96 5.96 10.96Q4.4 8.6 3.24 6Q2.12 3.4 1.6 0.52Q1.52 0.04 1.28 -0.16Q1.08 -0.36 0.76 -0.36Q0.44 -0.36 0.2 -0.24Q0 -0.12 0 0.24V9.8Q2.08 10.36 4.4 13.36Q6.68 16.36 7.88 19.12Q8.32 20.16 8.6 21.76Q8.84 23.32 8.84 25.12Q8.84 26.48 8.6 27.84Q8.4 29.24 7.88 30.6Q7.76 30.96 7.76 31.2Q7.76 31.68 8 31.96Q8.2 32.24 8.4 32.36Q8.6 32.48 8.96 32.28Q9.36 32.12 9.52 31.6Z", "flag8d": "M9.6 -30.4Q10.04 -29.12 10.24 -27.72Q10.44 -26.28 10.44 -24.92Q10.4 -23.04 9.88 -21Q9.32 -18.96 8.84 -17.84Q7.8 -15.28 5.88 -13.04Q3.92 -10.84 0 -9.44V-0.04Q0 0.24 0.2 0.4Q0.4 0.56 0.64 0.56Q0.92 0.56 1.24 0.36Q1.52 0.16 1.6 -0.32Q2.2 -3.16 3.92 -5.8Q5.64 -8.4 7.28 -10.76Q9.24 -13.76 10.72 -17.24Q12.16 -20.72 12.24 -24.48Q12.2 -26.88 11.8 -28.8Q11.4 -30.72 11.12 -31.72Q11.04 -32.04 10.88 -32.2Q10.68 -32.32 10.48 -32.32Q10 -32.32 9.68 -31.8Q9.32 -31.28 9.6 -30.4Z", "flag16u": "M10.88 31.84Q11 31.6 11.08 30.28Q11.16 28.96 11.16 27.44V26.56Q11.16 25.28 10.84 24.08Q10.56 22.88 10 21.76Q10 21.68 10 21.6Q9.96 21.52 9.96 21.4Q9.96 21.28 10 21.12Q10.16 20.88 10.56 19.4Q10.96 17.92 11 16.04Q11 15.64 10.96 15.32Q10.96 14.96 10.88 14.6Q10.6 12.68 9.64 11.28Q8.68 9.88 6.56 7.64Q4.88 6.08 3.48 4.76Q2.04 3.44 1.48 0.44Q1.4 0.12 1.16 0Q0.88 -0.08 0.68 -0.08Q0.48 -0.08 0.24 0Q0.04 0.12 0 0.32V15.84H0.2Q2.08 15.72 4.12 16.64Q6.2 17.56 8.28 21.6Q8.96 23.04 9.28 24.52Q9.56 26 9.56 27.56Q9.56 29.32 9.24 31.12Q9.2 31.24 9.2 31.32Q9.2 31.4 9.2 31.48Q9.2 31.88 9.44 32.2Q9.64 32.52 10.08 32.52Q10.28 32.52 10.48 32.36Q10.68 32.24 10.88 31.84ZM8.36 18.36Q7.88 17.64 7.36 16.96Q6.84 16.32 6.2 15.6Q4.76 14.08 3.52 12.8Q2.32 11.56 1.64 9.2Q1.6 9.12 1.6 9.08Q1.6 8.96 1.76 8.8Q1.92 8.68 2.16 8.68H2.48Q4.32 8.76 5.88 10.04Q7.4 11.32 8.4 12.88Q8.96 13.68 9.2 14.56Q9.48 15.48 9.48 16.44Q9.48 16.64 9.48 16.84Q9.48 17.04 9.44 17.24Q9.4 17.48 9.36 17.76Q9.32 18.04 9.16 18.28Q9.12 18.36 8.96 18.44Q8.8 18.52 8.64 18.52Q8.48 18.52 8.36 18.36Z", "flag16d": "M9.6 -31.44Q10.08 -28.88 9.92 -26.28Q9.8 -23.68 8.68 -21.32Q6.56 -17.28 4.32 -16.36Q2.08 -15.4 0.2 -15.52H0V-0.04Q0 0.12 0.2 0.24Q0.36 0.36 0.68 0.36Q0.92 0.36 1.16 0.28Q1.4 0.16 1.48 -0.16Q2.64 -4.48 6.4 -7.2Q10.12 -9.88 11.28 -14.32Q11.4 -15 11.4 -15.76Q11.36 -17.64 10.96 -19.12Q10.56 -20.6 10.4 -20.84Q10.36 -20.96 10.36 -21.12Q10.36 -21.24 10.4 -21.32Q10.4 -21.4 10.4 -21.48Q11.44 -23.8 11.6 -26.48Q11.76 -29.16 11.24 -31.6Q11.08 -32.24 10.88 -32.4Q10.64 -32.52 10.28 -32.48Q9.92 -32.44 9.72 -32.2Q9.52 -31.96 9.6 -31.44ZM9.04 -18.24Q9.2 -18.24 9.36 -18.16Q9.52 -18.08 9.56 -17.96Q9.72 -17.76 9.76 -17.48Q9.8 -17.2 9.84 -16.96Q9.88 -16.52 9.88 -16.16Q9.88 -14.16 8.8 -12.6Q7.76 -11.04 6.08 -9.76Q4.36 -8.48 2.48 -8.4H2.16Q1.92 -8.4 1.76 -8.52Q1.6 -8.64 1.6 -8.8Q1.6 -8.88 1.64 -8.92Q2.32 -11.28 3.72 -12.52Q5.12 -13.8 6.6 -15.32Q7.24 -16 7.76 -16.64Q8.28 -17.32 8.76 -18.08Q8.88 -18.24 9.04 -18.24Z", "flat": "M0.48 6.8Q0.68 7 0.84 7Q0.92 7 1 6.96Q1.08 6.92 1.08 6.92Q1.96 6.4 2.72 5.68Q3.48 5 4.24 4.48Q6.88 2.6 7.96 0.84Q9.08 -0.88 9.04 -2.28Q9 -4 7.92 -5Q6.88 -6 5.44 -6.12Q4.92 -6.12 4.28 -5.92Q3.68 -5.72 3.24 -5.44Q3.04 -5.28 2.8 -5.08Q2.52 -4.88 2.36 -4.88Q2.32 -4.88 2.28 -4.88Q2.2 -4.88 2.16 -4.92Q1.96 -5 1.84 -5.2Q1.72 -5.4 1.72 -5.6Q1.76 -6.8 1.88 -11.28Q2 -15.72 2 -16.88Q2 -17.2 1.76 -17.4Q1.56 -17.56 1.24 -17.56Q0.8 -17.56 0.44 -17.28Q0.04 -17 0 -16.44Q0 -15.04 0.12 -4.96Q0.24 5.08 0.48 6.8ZM1.88 3.24Q1.88 3.12 1.84 1.84Q1.76 0.52 1.76 -0.76Q1.76 -1.24 1.8 -1.6Q1.8 -1.92 1.84 -2.04Q2.12 -2.68 3 -3.32Q3.88 -3.96 4.64 -4Q5.52 -3.96 5.88 -3.2Q6.28 -2.48 6.28 -1.68Q6.2 -0.04 5.16 1.44Q4.08 2.88 2.72 3.72Q2.48 3.84 2.32 3.84Q2.04 3.84 1.96 3.6Q1.88 3.4 1.88 3.24Z", "nat": "M5.64 -7.24Q5.6 -7.24 5.56 -7.24Q5.52 -7.2 5.48 -7.2Q5.36 -7.16 4.08 -6.76Q2.8 -6.32 1.88 -6.28Q1.68 -6.28 1.6 -6.32Q1.48 -6.36 1.48 -6.48V-13.16Q1.48 -13.36 1.32 -13.52Q1.2 -13.64 1 -13.64H0.48Q0.28 -13.64 0.12 -13.52Q0 -13.36 0 -13.16V7.44Q0 7.8 0.36 7.8L0.44 7.76Q0.48 7.76 0.52 7.76Q0.56 7.76 0.6 7.72Q1.12 7.48 2.36 7.04Q3.6 6.56 4.56 6.52Q4.88 6.52 5.04 6.6Q5.24 6.72 5.24 6.96V12.92Q5.24 13.12 5.36 13.28Q5.52 13.4 5.72 13.4H6.24Q6.44 13.4 6.56 13.28Q6.72 13.12 6.72 12.92V-7.16Q6.72 -7.32 6.64 -7.4Q6.52 -7.48 6.4 -7.48Q6.36 -7.48 6.32 -7.48Q6.28 -7.48 6.24 -7.44ZM1.48 -1.56Q1.6 -2.04 2.84 -2.56Q4.04 -3.12 4.88 -3.16Q5.24 -3.2 5.24 -2.96V1.16Q5.12 1.72 3.96 2.24Q2.84 2.76 1.96 2.8Q1.76 2.8 1.6 2.72Q1.48 2.68 1.48 2.56Z", "sharp": "M9.48 -4.72Q9.68 -4.8 9.84 -5Q9.96 -5.2 9.96 -5.4V-8.24Q9.96 -8.4 9.88 -8.48Q9.8 -8.56 9.68 -8.56Q9.64 -8.56 9.6 -8.56Q9.52 -8.56 9.48 -8.52Q9.44 -8.52 9.04 -8.36Q8.68 -8.2 8.48 -8.16Q8.28 -8.16 8.08 -8.32Q7.92 -8.44 7.92 -8.68V-13.56Q7.92 -13.76 7.76 -13.88Q7.6 -14 7.36 -14Q7.04 -14 6.88 -13.88Q6.72 -13.76 6.72 -13.56V-8.36Q6.68 -8.04 6.6 -7.72Q6.48 -7.4 6.2 -7.2Q5.8 -6.96 5 -6.64Q4.24 -6.36 3.68 -6.2Q3.4 -6.24 3.32 -6.48Q3.2 -6.76 3.2 -7V-11.8Q3.2 -12 3.04 -12.12Q2.84 -12.24 2.64 -12.24Q2.32 -12.24 2.16 -12.12Q2 -12 2 -11.8V-6.4Q2 -5.96 1.84 -5.68Q1.72 -5.4 1.52 -5.32Q1.28 -5.2 0.92 -5.04Q0.52 -4.88 0.48 -4.88Q0.28 -4.8 0.12 -4.64Q0 -4.44 0 -4.24V-1.4Q0 -1.04 0.36 -1.04L0.44 -1.08Q0.48 -1.08 0.8 -1.24Q1.12 -1.36 1.4 -1.48L1.44 -1.52Q1.68 -1.52 1.84 -1.28Q2 -1.04 2 -0.8V3.16Q2 3.48 1.88 3.72Q1.76 4 1.56 4.08Q1.32 4.16 0.92 4.32Q0.52 4.48 0.48 4.52Q0.28 4.6 0.12 4.76Q0 4.96 0 5.16V8Q0 8.36 0.36 8.36L0.44 8.32Q0.48 8.32 0.8 8.2Q1.12 8.08 1.4 7.96Q1.48 7.92 1.52 7.92Q1.72 7.96 1.88 8.16Q2 8.4 2 8.56V13.48Q2 13.68 2.16 13.8Q2.32 13.92 2.52 13.92Q2.84 13.92 3 13.8Q3.2 13.68 3.2 13.48V7.92Q3.2 7.52 3.32 7.32Q3.44 7.08 3.6 7.04L6.04 6.04Q6.08 6.04 6.08 6.04L6.16 6Q6.44 6.04 6.56 6.28Q6.72 6.52 6.72 6.72V11.72Q6.72 11.92 6.88 12.04Q7.04 12.16 7.24 12.16Q7.56 12.16 7.76 12.04Q7.92 11.92 7.92 11.72V6.04Q7.92 5.8 8.04 5.52Q8.16 5.24 8.36 5.12Q8.6 5 9.04 4.84Q9.44 4.68 9.48 4.68Q9.68 4.6 9.84 4.4Q9.96 4.2 9.96 4V1.16Q9.96 1 9.88 0.92Q9.8 0.84 9.68 0.84Q9.64 0.84 9.6 0.84Q9.52 0.84 9.48 0.88L8.44 1.28Q8.24 1.28 8.08 1.08Q7.92 0.92 7.92 0.56V-3.16Q7.92 -3.4 8.08 -3.8Q8.2 -4.2 8.44 -4.32ZM6.72 1.8Q6.44 2.44 5.44 2.88Q4.44 3.36 3.68 3.4Q3.48 3.4 3.36 3.36Q3.24 3.28 3.2 3.2Q3.16 3.04 3.12 2.48Q3.08 1.92 3.08 1.2Q3.08 0.24 3.12 -0.64Q3.16 -1.48 3.2 -1.76Q3.36 -2.32 4.32 -2.76Q5.28 -3.24 6.12 -3.28Q6.32 -3.28 6.48 -3.24Q6.64 -3.16 6.72 -3.04Q6.8 -2.88 6.84 -2.24Q6.88 -1.6 6.88 -0.76Q6.88 0.08 6.84 0.8Q6.8 1.52 6.72 1.8Z", "rest1": "M11.28 4.36V0.68Q11.28 0.24 10.96 -0.08Q10.68 -0.36 10.24 -0.36H1.04Q0.6 -0.36 0.28 -0.08Q0 0.24 0 0.68V4.36Q0 4.8 0.28 5.08Q0.6 5.4 1.04 5.4H10.24Q10.68 5.4 10.96 5.08Q11.28 4.8 11.28 4.36Z", "rest2": "M11.28 -0.96V-4.64Q11.28 -5.08 10.96 -5.4Q10.68 -5.68 10.24 -5.68H1.04Q0.6 -5.68 0.28 -5.4Q0 -5.08 0 -4.64V-0.96Q0 -0.52 0.28 -0.24Q0.6 0.08 1.04 0.08H10.24Q10.68 0.08 10.96 -0.24Q11.28 -0.52 11.28 -0.96Z", "rest4": "M3.12 1.52Q3.6 2.12 4.04 2.72Q4.44 3.28 4.84 3.92Q4.92 4.04 5 4.24Q5.08 4.4 5.08 4.48Q5.08 4.52 5.08 4.56Q5.08 4.6 5.04 4.64Q4.96 4.76 4.88 4.8Q4.76 4.84 4.6 4.84Q4.48 4.84 4.28 4.8Q4.08 4.76 3.96 4.72Q3.88 4.72 3.8 4.72L3.48 4.6Q1.92 4.64 1 5.8Q0.08 6.92 0.04 8.44Q0.04 9.92 1.28 11.44Q2.48 12.96 4.68 14.64Q4.92 14.8 5.2 14.92Q5.48 15 5.72 15Q5.92 15 6.12 14.92Q6.28 14.88 6.32 14.76Q6.4 14.6 6.4 14.48Q6.4 14.2 6.2 13.96Q6 13.72 5.76 13.52Q5.36 13.48 5.08 12.92Q4.8 12.4 4.72 12.08Q4.56 11.6 4.56 11.04Q4.56 9.8 5.2 8.96Q5.84 8.16 7.08 8.12Q7.96 8.12 8.84 8.36Q9.72 8.6 10.24 8.8L10.28 8.84Q10.4 8.88 10.48 8.88Q10.56 8.88 10.6 8.88Q10.8 8.88 10.8 8.72Q10.76 8.32 10.24 7.56Q9.72 6.84 9.32 6.44Q8.16 5.08 7.36 3.8Q6.6 2.52 6.56 0.88Q6.56 0.8 6.56 0.76L6.6 0.48Q6.6 0.4 6.6 0.36Q6.76 -1.36 7.6 -2.84Q8.4 -4.28 9.24 -5.52Q9.4 -5.84 9.4 -6.12Q9.4 -6.44 9.32 -6.64Q9.24 -6.88 9.24 -6.88Q8.88 -7.28 6.2 -10.48Q3.48 -13.68 2.64 -14.6Q2.48 -14.76 2.28 -14.84Q2.12 -14.92 1.92 -14.92Q1.6 -14.92 1.36 -14.72Q1.12 -14.52 1.12 -14.08Q1.12 -13.8 1.28 -13.44Q1.52 -13.08 2.56 -11.68Q3.6 -10.28 3.72 -8.08Q3.72 -6.96 3.2 -5.68Q2.64 -4.4 1.32 -3Q1.04 -2.68 0.88 -2.4Q0.76 -2.08 0.76 -1.84Q0.8 -1.4 0.96 -1.16Q1.12 -0.88 1.16 -0.88Z", "rest8": "M5.36 -4.28Q5.32 -5.4 4.56 -6.16Q3.8 -6.92 2.68 -6.96Q1.56 -6.92 0.8 -6.16Q0.04 -5.4 0 -4.28Q0 -3.64 0.32 -3.12Q0.6 -2.6 1.08 -2.24Q1.56 -1.92 2.12 -1.72Q2.68 -1.56 3.24 -1.56Q3.68 -1.56 4.08 -1.64Q4.48 -1.72 4.8 -1.84Q5.2 -1.96 5.52 -2.08Q5.88 -2.24 6.24 -2.44Q6.36 -2.48 6.44 -2.48Q6.56 -2.48 6.6 -2.36Q6.64 -2.28 6.64 -2.12Q6.64 -1.92 6.6 -1.68Q6.36 -0.84 4.96 3.16Q3.56 7.16 2.88 9.52Q2.92 9.88 3.36 9.96Q3.8 10.04 4.04 10.04Q4.36 10.04 4.76 9.96Q5.12 9.88 5.44 9.64Q5.76 8.72 7.52 2.56Q9.24 -3.6 9.48 -4.48Q9.6 -5.04 9.72 -5.44Q9.84 -5.88 9.88 -6.04Q9.84 -6.32 9.68 -6.48Q9.48 -6.64 9.4 -6.68Q9.36 -6.68 9.24 -6.68Q9.12 -6.64 8.96 -6.52Q8.68 -6.2 7.56 -5.12Q6.44 -4.04 5.36 -3.88Z", "rest16": "M8.32 -4.44Q8.28 -5.6 7.52 -6.36Q6.76 -7.12 5.6 -7.16Q4.44 -7.12 3.68 -6.36Q2.92 -5.6 2.88 -4.44Q2.92 -3.2 3.92 -2.48Q4.88 -1.72 6.08 -1.72Q6.88 -1.72 7.72 -1.96Q8.52 -2.2 9.2 -2.6Q9.36 -2.68 9.48 -2.68Q9.68 -2.68 9.68 -2.4Q9.56 -1.6 8.64 1.2Q7.68 4 7.36 4.8Q7.08 5.36 6.48 5.72Q5.88 6.04 5.4 6.04Q5.44 5.8 5.44 5.64Q5.4 4.48 4.64 3.72Q3.88 2.96 2.72 2.92Q1.56 2.96 0.8 3.72Q0.04 4.48 0 5.64Q0.04 6.88 1.04 7.6Q2 8.36 3.2 8.36Q4 8.36 4.76 8.12Q5.52 7.88 6.2 7.52Q6.36 7.52 6.36 7.76L6.32 7.8Q6.32 7.84 6.32 7.84L2.52 19.16Q2.52 19.16 2.52 19.2L2.48 19.24Q2.48 19.52 2.76 19.76Q3.08 20 3.72 20Q4.56 20 4.84 19.72Q5.16 19.44 5.24 19.08L9.88 3.84Q10.68 1.24 11.16 -0.48Q11.68 -2.16 11.68 -2.24Q11.76 -2.44 12.2 -4.08Q12.64 -5.68 12.76 -6.28Q12.76 -6.32 12.8 -6.36Q12.8 -6.4 12.8 -6.44Q12.8 -6.64 12.64 -6.72Q12.48 -6.84 12.4 -6.88Q12.24 -6.88 12.16 -6.84Q12.04 -6.8 11.96 -6.72Q11.68 -6.4 10.56 -5.32Q9.4 -4.2 8.32 -4.04Z", "four": "M14.48 2.96V-5.6Q14.48 -5.84 14.4 -6.08Q14.32 -6.28 14 -6.28Q13.72 -6.28 13.56 -6.2Q13.36 -6.12 13.2 -5.92L9.4 -1.32Q9.28 -1.16 9.16 -0.96Q9.04 -0.76 9.04 -0.4V2.96H3.64Q6.32 0.44 9.64 -4.04Q12.96 -8.48 13.36 -9.32L13.4 -9.44Q13.4 -9.72 13.24 -9.88Q13.04 -10.04 12.8 -10.04Q12.48 -10.04 11.56 -10Q10.68 -9.96 10.08 -9.96Q9.48 -9.96 8.52 -10Q7.56 -10.04 7.24 -10.04Q6.96 -10.04 6.64 -9.92Q6.36 -9.76 6.32 -9.28Q6.12 -5.44 4.2 -1.96Q2.32 1.52 1.2 2.92L0.96 3.24Q0.96 3.24 0.96 3.28L0.92 3.32Q0.8 3.6 0.8 3.8Q0.8 4.12 1.04 4.28Q1.24 4.48 1.6 4.48H9.04V7Q9 7.8 8.52 8.12Q8 8.4 7.44 8.4Q6.96 8.4 6.76 8.64Q6.52 8.84 6.52 9.16Q6.52 9.48 6.68 9.72Q6.84 10 7.28 10H15.8Q16.12 10 16.36 9.8Q16.6 9.56 16.6 9.16Q16.6 8.76 16.32 8.56Q16.04 8.36 15.72 8.36Q15.4 8.4 14.96 8.08Q14.52 7.76 14.48 6.84V4.48H17.4Q18 4.44 18 3.72Q18 3.36 17.88 3.16Q17.72 2.96 17.4 2.96Z", "dot": "M4 0Q4 -0.88 3.44 -1.44Q2.88 -2 2 -2Q1.16 -2 0.6 -1.44Q0.04 -0.88 0 0Q0.04 0.84 0.6 1.4Q1.16 1.96 2 2Q2.88 1.96 3.44 1.4Q4 0.84 4 0Z", "wig": "M-1.2 -4.84Q-0.72 -4.88 -0.24 -5.16Q0.2 -5.48 0.52 -5.8Q0.64 -5.88 0.84 -5.96Q1.04 -6.04 1.24 -6.04Q2.64 -5.92 3.44 -5Q4.24 -4.04 6.2 -3.92Q6.84 -3.92 7.84 -4.28Q8.84 -4.68 10 -5.68Q10.36 -6.04 10.6 -6.36Q10.8 -6.72 10.8 -6.92Q10.8 -7.04 10.68 -7.12Q10.64 -7.16 10.52 -7.16Q10.28 -7.16 9.92 -7Q9.56 -6.8 9.12 -6.48Q9 -6.4 8.76 -6.32Q8.52 -6.24 8.28 -6.24Q6.88 -6.36 6.08 -7.32Q5.32 -8.24 3.36 -8.36Q2.68 -8.36 1.76 -7.92Q0.84 -7.52 -0.12 -6.76L-0.92 -6.04Q-1.44 -5.44 -1.44 -5.08Q-1.44 -4.84 -1.2 -4.84Z"};
const glyph = {}; for (const k in G) glyph[k] = new Path2D(G[k]);
const SCALES = {major:[0,2,4,5,7,9,11], minor:[0,2,3,5,7,8,10], dorian:[0,2,3,5,7,9,10]};
const mod = (a, n) => ((a % n) + n) % n;

/* which sharps or flats belong to this home note and scale */
const FIFTHS = {0:0,7:1,2:2,9:3,4:4,11:5,6:6,1:-5,8:-4,3:-3,10:-2,5:-1};
const LET = 'CDEFGAB', NAT = [0,2,4,5,7,9,11], SHARPS = [3,0,4,1,5,2,6], FLATS = [6,2,5,1,4,0,3];
function keyOf(home, scale) {
  const n = FIFTHS[mod(home + (scale === 'minor' ? 3 : scale === 'dorian' ? -2 : 0), 12)];
  const alt = [0,0,0,0,0,0,0];
  for (let i = 0; i < Math.abs(n); i++) n > 0 ? alt[SHARPS[i]] = 1 : alt[FLATS[i]] = -1;
  return {n, alt};
}
function spell(m, key, down = 0, bend = 0) {                       // -> letter, place on the staff, and the sign it needs
  const pc = mod(m, 12); let best = null;
  if (bend) { const b = spell(m - bend, key), a = b.a + bend; if (Math.abs(a) < 2) best = {l: b.l, a, sign: a === 0 ? 'nat' : a > 0 ? 'sharp' : 'flat'}; }   // #5 is written on the 5's own line, a half step up
  if (!best) for (let l = 0; l < 7; l++) for (const a of [0, 1, -1]) {
    if (mod(NAT[l] + a, 12) !== pc) continue;
    const same = a === key.alt[l], cost = same ? 0 : a === 0 ? 1 : (a > 0) === (key.n >= 0) ? 2 : 3;
    if (!best || cost < best.cost) best = {l, a, cost, sign: same ? null : a === 0 ? 'nat' : a > 0 ? 'sharp' : 'flat'};
  }
  const oct = Math.floor((m - best.a) / 12) - 1;
  return {...best, step: (oct - down) * 7 + best.l - 30, name: LET[best.l] + (best.a > 0 ? '♯' : best.a < 0 ? '♭' : '')};  // step 0 = bottom line
}
/* the number to play: 1 is home, 8 is home again higher, "3½" sits between 3 and 4 */
function number(m, home, scale) {
  const s = SCALES[scale] || SCALES.major, rel = m - home, o = Math.floor(rel / 12), r = mod(rel, 12);
  let i = s.indexOf(r), half = '';
  if (i < 0) { i = s.filter(x => x < r).length - 1; half = '½'; }
  const n = i + 1 + 7 * o;
  return n > 0 ? {n: n + half, low: false} : {n: (i + 1) + half, low: true};
}
/* note number (1 = home, 0 = the 7 below it, -2 = low 5) -> MIDI */
function midi(n, home, scale) {
  const s = SCALES[scale] || SCALES.major, i = n - 1;
  return home + 12 * Math.floor(i / 7) + s[mod(i, 7)];
}
/* the same note as do re mi. The home note is always do; me, le and te are the darker mi, la and ti */
const SING = {0: 'do', 2: 're', 3: 'me', 4: 'mi', 5: 'fa', 7: 'sol', 8: 'le', 9: 'la', 10: 'te', 11: 'ti'}, UP = {1: 'di', 3: 'ri', 6: 'fi', 8: 'si', 10: 'li'}, DOWN = {1: 'ra', 3: 'me', 6: 'se', 8: 'le', 10: 'te'},
  sing = (m, home, bend = 0) => { const r = mod(m - home, 12); return (bend > 0 && UP[r]) || (bend < 0 && DOWN[r]) || SING[r] || UP[r] || ''; };       // raised: di ri fi si li
/* the scale up and back down, one note on every beat, for as long as the loop is */
function guide(home, scale, beats) { const run = [1, 2, 3, 4, 5, 6, 7, 8, 8, 7, 6, 5, 4, 3, 2, 1]; return Array.from({length: beats}, (_, t) => ({t, d: 1, m: midi(run[t % 16], home, scale), v: false})); }
/* "3 3 4 5:2 L5 r:1" -> notes. A length after ":" is in beats. L5 = low 5, #5 = a half step higher, b7 = a half step lower, #L5 = both, r = rest, ~ after a note = wobble */
function tune(text, o = {}) {
  const home = o.home ?? 62, scale = o.scale || 'major', out = []; let t = o.from || 0;
  for (const w of text.trim().split(/\s+/)) {
    const [a, b] = w.split(':'), v = /~/.test(w), d = parseFloat(b) || 1, bend = a[0] === '#' ? 1 : a[0] === 'b' ? -1 : 0, n = a.replace(/[~#b]/g, '');
    if (n !== 'r') out.push({t, d, m: midi(n[0] === 'L' ? +n.slice(1) - 7 : +n, home, scale) + bend, ...(bend && {bend}), ...(v && {v: true})});
    t += d;
  }
  return out;
}

const STYLE = {iron:'#1d2023', lane:'#262a2e', home:'#33393e', grid:'#3a4147', bar:'#6d7880', steel:'#aab4ba', steelInk:'#15181a',
  hot:'#ffe7a3', glow:'#ff7a3c', cool:'#7d3b2c', coolInk:'#f3d9cf', paper:'#e9ecec', ink:'#1a1c1e', faint:'#8d979c', mine:'#4fd882', mineInk:'#0b7a3d', red:'#b32a17',
  font:'"Big Shoulders Display","Arial Narrow",Impact,sans-serif', text:'Barlow,"Segoe UI",Roboto,sans-serif'};
const WORDS = {vibrato:'vibrato: a wobble', rest:'rest: silence', flat:'flat: a tiny bit lower', sharp:'sharp: a tiny bit higher',
  natural:'natural: back to plain', phrase:'phrase: one musical sentence', scale:'scale: notes in a row, like stairs'};

class SongRoll {
  constructor(el, o = {}) {
    this.el = el;
    this.o = {notes: [], home: 62, scale: 'major', beats: 16, bar: 4, roller: true, sheet: true, words: true, pulse: false, low: -5, high: 14, empty: '', sheetEmpty: '', ...o};
    const css = getComputedStyle(el), v = n => css.getPropertyValue(n).trim() || undefined, pick = {iron: v('--roll-ground'), paper: v('--roll-paper'), red: v('--roll-wob'), hot: v('--spark'), glow: v('--hot'), ink: v('--roll-ink')};
    for (const k in pick) pick[k] ?? delete pick[k];
    this.style = {...STYLE, ...pick, ...o.style}; this.fly = []; this.beat = 0; this.sel = -1;
    this.a = document.createElement('canvas'); this.b = document.createElement('canvas');
    this.a.className = 'roll-bar'; this.b.className = 'roll-sheet';
    for (const c of this.o.sheetFirst ? [this.b, this.a] : [this.a, this.b]) { c.style.cssText = 'display:block;width:100%'; el.append(c); }
    this.a.setAttribute('role', 'img'); this.a.setAttribute('aria-label', 'Rolling bar. Blocks roll to the glowing line. Higher is higher, longer is longer.');
    this.b.setAttribute('role', 'img'); this.b.setAttribute('aria-label', 'The same notes as sheet music, scrolling along.');
    this.b.hidden = !this.o.sheet; if (this.b.hidden) this.b.style.display = 'none'; if (!this.o.roller) this.a.style.display = 'none';   // roller: false = sheet music only
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(el);
    this.drag(this.a); this.drag(this.b); this.size();
    document.fonts?.ready.then(() => this.draw());
  }
  set(o) { const had = this.o.sheet; Object.assign(this.o, o); this.words = null; if (this.o.sheet !== had) { this.b.hidden = !this.o.sheet; this.b.style.display = this.o.sheet ? 'block' : 'none'; } this.size(); }
  select(i) { this.sel = i; this.draw(); }
  size() {
    const w = this.el.clientWidth; if (!w) return;
    const r = Math.min(3, devicePixelRatio || 1); this.w = w; this.r = r;
    const tall = (h, small, big) => (typeof h === 'function' ? h(w, this.o) : h) || (w < 520 ? small : big); this.ha = tall(this.o.barHeight, 196, 280); this.hb = tall(this.o.sheetHeight, 128, 156) + this.under();
    for (const [c, h] of [[this.a, this.ha], [this.b, this.hb]]) { c.width = w * r; c.height = h * r; c.style.height = h + 'px'; }
    this.px = this.o.px || this.o.print?.roll || Math.max(50, Math.min(84, w / 8.5)); this.x0 = Math.round(w < 520 ? Math.max(104, w * .3) : w * .24);
    const cw = Math.min(16, w < 520 ? 12 : 16) * (3.6 + Math.abs(keyOf(this.o.home, this.o.scale).n) * 1.05); this.x0 = Math.max(this.x0, Math.round(cw + this.px * .55));      // the note on the line stays clear of the clef
    if (this.o.still) { this.x0 = (w < 520 ? 92 : 130) + (this.o.print?.time ? 24 : 0); this.gap = this.o.print ? 18 : 0; this.tail = this.o.print && this.o.beats % this.o.bar && this.o.notes.at(-1)?.d < .6 ? 20 : 0; this.px = Math.min(110, (w - this.x0 - 6 - this.tail - this.gap * Math.floor(this.o.beats / this.o.bar)) / this.o.beats); }
    this.draw();
  }
  at(beat, playing = true) { this.beat = beat; this.playing = playing; this.draw(); }
  x(t) { return this.x0 + (this.o.still ? t * this.px + Math.floor(t / this.o.bar + 1e-6) * (this.gap || 0) : (t - this.beat) * this.px); }     // a standing sheet has a little air at every bar line
  fit() {
    const h = this.ha, thick = row => Math.min(34, Math.max(20, row * 2)); let [lo, hi] = this.range(), row = h / (hi - lo), bh = thick(row); const N = this.o.notes.map(n => n.m - this.o.home), a = Math.min(...N), b = Math.max(...N), edge = bh / 2 + 2;
    if (N.length && ((a - lo) * row < edge || (hi - b) * row < edge)) { row = Math.min(row, (h - 2 * edge) / (b - a || 1)); lo = a - Math.max(edge, Math.min((a - lo) * row, h - edge - (b - a) * row)) / row; hi = lo + h / row; }
    return {lo, hi, row, bh};
  }
  range() {
    let lo = this.o.low, hi = this.o.high;
    for (const n of this.o.notes) { lo = Math.min(lo, n.m - this.o.home); hi = Math.max(hi, n.m - this.o.home); }
    return [lo - 1.4, hi + 1.4];
  }
  /* every copy of the loop that can be seen now */
  *copies() {
    if (this.o.still) { yield 0; return; } const L = this.o.beats, from = this.beat - this.x0 / this.px - 1, to = this.beat + (this.w - this.x0) / this.px + 1;
    for (let k = Math.max(0, Math.floor(from / L)); k * L < to; k++) yield k;
  }
  now() {                                        // the note under the glowing line, or null
    const p = mod(this.beat, this.o.beats); if (this.beat < (this.o.wait || 0) - .02) return null;
    return this.o.notes.find(n => p >= n.t - 1e-6 && p < n.t + n.d - .04) || null;
  }
  /* what the staff shows: the notes, or the scale while there are none */
  get both() { return !!(this.o.mine && this.o.guide?.length && this.o.notes.length); }
  get written() {
    const {notes: N, guide: G} = this.o; if (!this.both) return N.length ? N : G || [];
    return [...G.filter(g => !N.some(n => n.t < g.t + g.d - .01 && n.t + n.d > g.t + .01)).map(g => ({...g, grey: true})), ...N.map(n => ({...n, mine: true}))].sort((a, b) => a.t - b.t);
  }
  under() { return this.o.spelled ? 56 + (this.o.saws ? this.o.sawH || 68 : 0) : 0; }
  label(n) { return number(n.m, this.o.home, this.o.scale); }
  draw() { if (!this.w) return; if (this.o.roller) this.drawBar(); if (this.o.sheet) this.drawSheet(); }

  drawBar() {
    const c = this.a.getContext('2d'), {w, ha: h, o, style: S} = this, {lo, hi, row, bh} = this.fit();
    const y = m => h - (m - o.home - lo) * row, key = keyOf(o.home, o.scale);
    c.setTransform(this.r, 0, 0, this.r, 0, 0); c.fillStyle = S.iron; c.fillRect(0, 0, w, h);
    for (let n = Math.ceil(lo); n <= hi; n++) {
      const deg = number(o.home + n, o.home, o.scale); if (/½/.test(deg.n)) continue;
      const isHome = mod(n, 12) === 0; c.fillStyle = isHome ? S.home : S.lane;
      c.fillRect(0, y(o.home + n) - row * .42, w, row * .84);
    }
    for (const k of this.copies()) for (let b = 0; b < o.beats; b++) {
      const X = this.x(k * o.beats + b); if (X < -2 || X > w + 2) continue;
      c.fillStyle = b % o.bar ? S.grid : S.bar; c.fillRect(X - (b % o.bar ? .5 : 1), 0, b % o.bar ? 1 : 2, h);
      if (b === 0 && k > 0) { c.fillStyle = S.glow; c.fillRect(X - 2, 0, 3, h); }
    }
    c.textBaseline = 'middle';
    const marks = o.pulse && (!o.notes.length || this.both); if (marks) this.beatMarks(c, h);
    const p = mod(this.beat, o.beats);
    if (!marks) for (const k of this.copies()) o.notes.forEach((n, i) => {
      const X = this.x(k * o.beats + n.t), W = n.d * this.px - 3; if (X > w || X + W < 0) return;
      const Y = y(n.m) - bh / 2, abs = k * o.beats + n.t, on = this.beat >= Math.max(abs, this.o.wait ?? abs) - .02 && this.beat < abs + n.d - .04, gone = this.beat >= abs + n.d - .04;
      const g = c.createLinearGradient(0, Y, 0, Y + bh);
      if (on) { g.addColorStop(0, '#fff6d8'); g.addColorStop(.5, S.hot); g.addColorStop(1, S.glow); }
      else if (gone) { g.addColorStop(0, '#8f4635'); g.addColorStop(1, S.cool); }
      else { g.addColorStop(0, '#d3dade'); g.addColorStop(.48, S.steel); g.addColorStop(.5, '#929da4'); g.addColorStop(1, '#a5b0b6'); }
      c.fillStyle = g; c.beginPath();
      if (this.wobbly(n)) {                       // the far end of a long note wobbles
        const q = Math.min(W, this.px * .9); c.moveTo(X, Y); c.lineTo(X + q, Y);
        for (let s = q; s <= W; s += 3) c.lineTo(X + s, Y + Math.sin((s - q) / 5.5) * 3.2);
        for (let s = W; s >= q; s -= 3) c.lineTo(X + s, Y + bh + Math.sin((s - q) / 5.5) * 3.2);
        c.lineTo(X, Y + bh); c.closePath();
      } else c.roundRect(X, Y, Math.max(4, W), bh, 3);
      c.fill();
      if (i === this.sel) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); }
      const L = this.label(n); c.fillStyle = gone ? S.coolInk : S.steelInk; c.textAlign = 'left';
      c.font = `800 ${bh * .92}px ${S.font}`; const tx = X + (W > 26 ? 8 : 3);
      c.fillText(L.n, tx, Y + bh * .53); const tw = c.measureText(L.n).width;
      if (L.low) c.fillRect(tx, Y + bh - 4, tw, 2);
      if (on) this.top = () => { c.fillStyle = S.hot; c.beginPath(); c.roundRect(X + 2, Y + 1, Math.min(W - 2, tw + 12), bh - 2, 3); c.fill(); c.fillStyle = S.steelInk; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `800 ${bh * .92}px ${S.font}`; c.fillText(L.n, tx, Y + bh * .53); if (L.low) c.fillRect(tx, Y + bh - 4, tw, 2); };
      if (W > tw + 34) { c.font = `700 ${Math.max(13, bh * .5)}px ${S.text}`; c.globalAlpha = .75; c.fillText(spell(n.m, key, 0, n.bend).name, tx + tw + 7, Y + bh * .55); c.globalAlpha = 1; }
    });
    if (!o.notes.length && o.empty) { c.fillStyle = '#e4e8ea'; c.textAlign = 'left'; c.font = `700 ${w < 520 ? 19 : 24}px ${S.text}`; this.lines(c, o.empty, this.x0 + 18, h / 2, w - this.x0 - 30, w < 520 ? 25 : 31); }
    for (const q of o.trace || []) { const X = this.x(q.t); if (X > -4 && X < w) { c.fillStyle = S.hot; c.beginPath(); c.arc(X, y(q.m), 3, 0, 7); c.fill(); } }
    this.line(c, h, true); this.sparks(c, y); this.top?.(); this.top = null; this.fade(c, h, S.iron);
  }
  /* notes arrive out of the edge, never cut in half by it */
  fade(c, h, col) { if (this.o.still) return; const g = c.createLinearGradient(this.w - 44, 0, this.w, 0), [r, G, b] = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16)); g.addColorStop(0, `rgba(${r},${G},${b},0)`); g.addColorStop(1, `rgb(${r},${G},${b})`); c.fillStyle = g; c.fillRect(this.w - 44, 0, 44, h); }
  /* a small saw standing on its handle, bent, with a glow about where this note sings. Only rough: every blade is different */
  saw(c, X, Y, H, m, on, mine) {
    const f = Math.max(0, Math.min(1, (m - 60) / 29)), at = .24 + .56 * f, A = 5 + 5 * f, top = Y + 2, len = H - 18, S = this.style;
    const x = s => X + A * Math.sin((s - at) * 3.4), y = s => top + len * (1 - s), wide = s => 6.5 - 3.6 * s;
    c.beginPath(); c.moveTo(x(0) - wide(0), y(0)); for (let s = .1; s <= 1.001; s += .1) c.lineTo(x(s) - wide(s), y(s)); for (let s = 1; s >= -.001; s -= .1) c.lineTo(x(s) + wide(s), y(s)); c.closePath();
    c.fillStyle = '#9aa6ac'; c.fill(); c.strokeStyle = S.ink; c.lineWidth = 1.4; c.stroke();
    c.fillStyle = '#7a3a22'; c.beginPath(); c.roundRect(x(0) - 9, y(0), 18, 14, 4); c.fill();
    c.fillStyle = on ? 'rgba(255,122,60,.55)' : mine ? 'rgba(20,150,80,.35)' : 'rgba(255,122,60,.3)'; c.beginPath(); c.arc(x(at), y(at), on ? 13 : 9, 0, 7); c.fill(); c.fillStyle = on ? S.red : mine ? S.mineInk : '#e0561f'; c.beginPath(); c.arc(x(at), y(at), 5, 0, 7); c.fill();
  }
  /* pulse: true and no notes: a mark for every beat rolls to the target. The first beat of each bar is the big one, with the bar's number */
  beatMarks(c, h) {
    const {o, style: S} = this, Y = h / 2, G = o.guide?.length ? o.guide : null, R = G ? Math.min(34, h * .4) : Math.min(34, h * .17), gem = (x, r) => { c.beginPath(); c.moveTo(x, Y - r); c.lineTo(x + r, Y); c.lineTo(x, Y + r); c.lineTo(x - r, Y); c.closePath(); };
    const M = G ? this.written : Array.from({length: o.beats}, (_, t) => ({t, d: 1})), sel = this.both ? o.notes[this.sel] : null;
    for (const k of this.copies()) M.forEach((n, i) => {
      const at = k * o.beats + n.t, X = this.x(at), one = n.t % o.bar === 0, since = this.beat - at, room = Math.min(...[M[i - 1] && n.t - M[i - 1].t, M[i + 1] && M[i + 1].t - n.t].filter(Boolean), 9) * this.px * .62, r = Math.min(room, one ? R : R * (G ? .76 : .58)); if (X + n.d * this.px < -R * 2 || X > this.w + R * 2) return;
      const hit = this.playing && since >= 0 && since < .3, gone = since > .3 && this.playing, tint = n.mine ? S.mine : n.grey ? '#59636a' : one ? S.hot : S.steel;
      if (n.mine) { c.fillStyle = gone ? '#1f5c39' : '#2b8f57'; c.beginPath(); c.roundRect(X, Y - 6, Math.max(6, n.d * this.px - 6), 12, 6); c.fill(); }          // how long your note lasts
      gem(X, r * (hit ? 1.35 - since : 1)); c.fillStyle = hit ? '#fff6d8' : since > 0 && this.playing ? n.mine ? '#1f5c39' : S.cool : tint; c.fill();
      if (sel && n.t === sel.t) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); }
      if (G && since >= -.02 && since < Math.min(.6, n.d)) this.top = () => { gem(X, r * .98); c.fillStyle = n.mine ? S.mine : S.hot; c.fill(); c.fillStyle = S.steelInk; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${r * 1.15}px ${S.font}`; c.fillText(this.label(n).n, X, Y + 2); };   // the beat to play now goes on top of the flash
      if (G || one) { c.fillStyle = gone || n.grey ? S.coolInk : S.steelInk; c.textAlign = 'center'; c.font = `800 ${r * 1.05}px ${S.font}`; const L = G ? this.label(n) : {n: n.t / o.bar + 1}; c.fillText(L.n, X, Y + 2); if (L.low) c.fillRect(X - r * .3, Y + r * .5, r * .6, 2); }
    });
    const beat = this.playing && this.beat >= 0 ? mod(this.beat, 1) : 1; c.strokeStyle = '#fff1c4'; c.lineWidth = 3 + 4 * Math.max(0, 1 - beat * 3); gem(this.x0, R * (1.2 + .3 * Math.max(0, 1 - beat * 3))); c.stroke();   // the target jumps on every beat
  }
  /* sparks jump off the line when a note starts */
  sparks(c, y) {
    if (this.o.sparks === false || matchMedia('(prefers-reduced-motion:reduce)').matches) return; if (!this.playing) { this.fly = []; this.t0 = 0; return; }
    const t = performance.now(), dt = Math.min(.05, (t - (this.t0 || t)) / 1000), beats = this.o.pulse && (!this.o.notes.length || this.both), b = Math.floor(this.beat + .02), n = !this.playing ? null : beats ? this.beat < -.02 ? null : {t: b % this.o.beats, m: 0} : this.now(); this.t0 = t;
    const id = n && Math.floor(this.beat / this.o.beats) + ':' + n.t;
    if (n && id !== this.lit) for (let i = 0; i < (beats && b % this.o.bar ? 9 : 26); i++) { const a = -Math.PI * (.1 + Math.random() * .8), v = 90 + Math.random() * 260; this.fly.push({x: this.x0, y: beats ? this.ha / 2 : y(n.m), vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: .35 + Math.random() * .5, L: .85}); }
    this.lit = id;
    this.fly = this.fly.filter(p => (p.l -= dt) > 0);
    c.lineCap = 'round'; for (const p of this.fly) { p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; c.globalAlpha = Math.min(1, p.l * 3); c.strokeStyle = p.l > .4 ? '#fff6d8' : this.style.glow; c.lineWidth = 2; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .03, p.y - p.vy * .03); c.stroke(); }
    c.globalAlpha = 1;
  }
  line(c, h, bright) {
    const x = this.x0, S = this.style, g = c.createLinearGradient(x - 16, 0, x + 16, 0);
    if (bright) { g.addColorStop(0, 'rgba(255,122,60,0)'); g.addColorStop(.5, 'rgba(255,150,80,.55)'); g.addColorStop(1, 'rgba(255,122,60,0)'); c.fillStyle = g; c.fillRect(x - 16, 0, 32, h); }
    c.fillStyle = bright ? '#fff1c4' : S.red; c.fillRect(x - 1.5, 0, 3, h);
  }
  lines(c, text, x, y, w, lh) {
    const out = ['']; for (const t of text.split(' ')) { const n = (out.at(-1) + ' ' + t).trim(); c.measureText(n).width > w && out.at(-1) ? out.push(t) : out[out.length - 1] = n; }
    out.forEach((s, i) => c.fillText(s, x, y + (i - (out.length - 1) / 2) * lh));
  }
  wobbly(n) { return n.v ?? n.d >= 3; }

  /* cut a stretch of beats into lengths that music can write down, never across a bar line */
  pieces(t, d) {
    const out = [], B = this.o.bar, ok = [8, 6, 4, 3, 2, 1.5, 1, .75, .5, .25];
    t = Math.round(t * 4) / 4; d = Math.max(.25, Math.round(d * 4) / 4);
    while (d > .01) { const room = Math.min(d, B - mod(t, B)), p = ok.find(x => x <= room + .001 && (x < 1 || mod(t, .5) === 0)) || .25; out.push({t, d: p}); t += p; d -= p; }
    return out;
  }
  /* short notes that touch, inside one printed beat, are joined by a bar across their sticks */
  beams(N, v, g) {
    const out = []; let G = []; const flush = () => { if (G.length > 1) out.push(G); G = []; };
    for (const n of [...N].sort((a, b) => a.t - b.t)) { const l = G.at(-1); if (n.d * v > .99 || (l && (Math.floor(n.t / g + 1e-6) !== Math.floor(l.t / g + 1e-6) || Math.abs(l.t + l.d - n.t) > .01))) flush(); if (n.d * v < .99) G.push(n); }
    flush(); return out;
  }
  beam(c, G, {sp, y, x, up, step, v, on}) {
    const S = this.style, hw = 1.18 * sp, X = G.map(n => x(n) + (up ? hw - 1.3 : 0)), Y = G.map(n => y(step(n))), dx = X.at(-1) - X[0], tilt = Math.max(-sp * .9, Math.min(sp * .9, (Y.at(-1) - Y[0]) * .5)) / dx, far = (up ? -1 : 1) * sp * 2.8;
    const a = (up ? Math.min : Math.max)(...Y.map((q, i) => q + far - tilt * (X[i] - X[0]))), at = q => a + tilt * (q - X[0]), many = n => { const d = n.d * v; return d >= .5 ? 1 : d >= .25 ? 2 : 3; }, thick = sp * .48, gap = sp * .74 * (up ? 1 : -1);
    if (X.at(-1) < -20 || X[0] > this.w + 20) return;
    G.forEach((n, i) => { c.fillStyle = on(n) ? S.red : S.ink; c.fillRect(X[i], Math.min(Y[i], at(X[i])), 1.4, Math.abs(Y[i] - at(X[i]))); });
    c.fillStyle = S.ink; const bar = (p, q, k) => { const o = k * gap, z = up ? thick : -thick; c.beginPath(); c.moveTo(p, at(p) + o); c.lineTo(q, at(q) + o); c.lineTo(q, at(q) + o + z); c.lineTo(p, at(p) + o + z); c.closePath(); c.fill(); };
    for (let k = 0; k < 3; k++) { if (k === 0) { bar(X[0], X.at(-1) + 1.4, 0); continue; }
      G.forEach((n, i) => { if (many(n) <= k) return; const next = G[i + 1] && many(G[i + 1]) > k, prev = G[i - 1] && many(G[i - 1]) > k; if (next) bar(X[i], X[i + 1] + 1.4, k); else if (!prev) i ? bar(X[i] - sp * .9, X[i] + 1.4, k) : bar(X[i], X[i] + sp * .9, k); }); }
  }
  events() {                                     // which word can float by, and where
    const o = this.o, N = o.notes, key = keyOf(o.home, o.scale), ev = {}; if (!N.length) return [];
    const add = (w, t) => { if (!(w in ev)) ev[w] = t; };
    for (const n of N) if (this.wobbly(n)) add('vibrato', n.t);
    for (const n of N) { const s = spell(n.m, key, 0, n.bend); if (s.sign === 'nat') add('natural', n.t); else if (s.a > 0) add('sharp', n.t); else if (s.a < 0) add('flat', n.t); }
    N.forEach((n, i) => { const g = N[i + 1] && N[i + 1].t - n.t - n.d; if (g >= .5) add('rest', n.t + n.d); });
    for (let i = 0; i + 2 < N.length; i++) { const a = N[i + 1].m - N[i].m, b = N[i + 2].m - N[i + 1].m; if (a && Math.abs(a) < 3 && Math.abs(b) < 3 && a * b > 0) { add('scale', N[i].t); break; } }
    if (N.length > 3) add('phrase', N[0].t);
    return ['vibrato', 'phrase', 'scale', 'rest', 'sharp', 'flat', 'natural'].filter(w => w in ev).map(w => ({w, t: ev[w]}));
  }
  drawSheet() {
    const c = this.b.getContext('2d'), {w, o, style: S} = this, h = this.hb - this.under(), N = this.written, own = o.notes.length && !this.both, key = keyOf(o.home, o.scale), sp = Math.min(w < 520 ? 12 : 16, h * .074), u = sp / 10;
    const high = o.octave ?? (o.home >= 69 ? 1 : 0), mid = h * (o.words && own ? .6 : .52), y = step => mid + (4 - step) * sp / 2;         // step 4 = middle line
    const put = (g, X, step, col) => { c.save(); c.translate(X, y(step)); c.scale(u, u); c.fillStyle = col || S.ink; c.fill(glyph[g]); c.restore(); };
    c.setTransform(this.r, 0, 0, this.r, 0, 0); c.fillStyle = S.paper; c.fillRect(0, 0, w, this.hb);
    c.fillStyle = S.faint; for (let i = 0; i < 5; i++) c.fillRect(0, y(i * 2) - .6, w, 1.2);
    if (!o.still) this.line(c, o.spelled ? h : this.hb, false);                                       // under the notes, and never through the words
    const signs = new Map(), said = {}; let inBar = -1; for (const n of [...N].sort((a, b) => a.t - b.t)) { const s = spell(n.m, key, high, n.bend), b = Math.floor(n.t / o.bar + 1e-6); if (b !== inBar) { inBar = b; for (const k in said) delete said[k]; } if ((said[s.step] ?? key.alt[s.l]) !== s.a) signs.set(n, s.a === 0 ? 'nat' : s.a > 0 ? 'sharp' : 'flat'); said[s.step] = s.a; }   // as in print: a sign lasts to the end of its bar
    const rests = [], hush = (t, d) => { if (!o.print) return this.pieces(t, d); const six = o.bar === 6, g = six ? 1 : 1 / (o.print.value || 1), h = six ? 3 - mod(t, 3) : 99; if (h < d - .01) return [...hush(t, h), ...hush(t + h, d - h)]; const k = g - mod(t, g); return k < g - .01 && k < d - .01 ? [...this.pieces(t, k), ...this.pieces(t + k, d - k)] : this.pieces(t, d); }; let t = 0;      // in print, a rest first fills up its beat, and in 6 never crosses the middle of the bar
    if (N.length || o.still && o.print) { for (const n of [...N].sort((a, b) => a.t - b.t)) { if (n.t > t + .1) rests.push(...hush(t, n.t - t)); t = Math.max(t, n.t + n.d); } if (o.beats > t + .1) rests.push(...hush(t, o.beats - t)); }
    const pr = o.print, v = pr?.value || 1, groups = pr ? this.beams(N, v, pr.beam || 1) : [], held = new Map(); groups.forEach(G => { const up = G.reduce((a, n) => a + spell(n.m, key, high, n.bend).step, 0) / G.length < 4; G.forEach(n => held.set(n, up)); });      // print: {value, beam, time, marks}, for tunes that are free to print. value .5 = our beat is half a printed beat
    const cx = own ? 15 : 0, ox = o.spelled ? cx - sp * .59 : sp * .15;      // spelled: the head sits right under its beat
    /* old tunes: a note's name shrinks until it clears the names beside it. A very short note has no letter, and its name moves aside for a big one after it */
    const fit = new Map(); if (pr && o.spelled) {
      const wide = (txt, px, bold) => { c.font = bold ? `800 ${px}px ${S.font}` : `700 ${px}px ${S.text}`; return c.measureText(txt).width; }, L = [...N].sort((a, b) => a.t - b.t).map(n => { const tiny = n.d < .3, name = tiny ? 14 : n.d < .9 || n.d * this.px < 34 ? 21 : 28, letter = tiny ? 0 : n.d < .9 ? 15 : 18, word = sing(n.m, o.home, n.bend); return {n, name, letter, x: this.x(n.t), off: 0, w: wide(word, name, true), l: letter ? wide(spell(n.m, key, high, n.bend).name, letter) : 0}; });
      L.forEach((a, i) => { const b = L[i + 1]; if (b && !a.letter && b.letter) a.off = Math.max(0, Math.min((a.w + b.w) / 2 + 2 - (b.x - a.x), i ? a.x - L[i - 1].x - (a.w + L[i - 1].w) / 2 - 2 : 9)); });
      L.forEach((a, i) => { let p = 1, q = 1; for (const b of [L[i - 1], L[i + 1]]) if (b) { const gap = Math.abs((b.x - b.off) - (a.x - a.off)) - 2; p = Math.min(p, gap / ((a.w + b.w) / 2)); if (a.l && b.l) q = Math.min(q, (Math.abs(b.x - a.x) - 2) / ((a.l + b.l) / 2)); } fit.set(a.n, {name: Math.max(10, Math.floor(a.name * p)), letter: a.letter && Math.max(10, Math.floor(a.letter * q)), off: a.off}); });
    }
    for (const k of this.copies()) {
      const at = t => this.x(k * o.beats + t);
      for (let b = 0; b <= o.beats; b += o.bar) { const X = o.spelled && !own ? at(b) - this.px * .5 : at(b) - sp * (o.still && b === o.beats ? .2 : .9); c.fillStyle = S.ink; if (b === o.beats && o.last !== false) { c.fillRect(X - 3, y(8), 3.5, sp * 4); c.fillRect(X - 7, y(8), 1.4, sp * 4); c.beginPath(); c.arc(X - 12, y(3), 2, 0, 7); c.arc(X - 12, y(5), 2, 0, 7); c.fill(); } else if (b) c.fillRect(X, y(8), 1.4, sp * 4); }
      for (const r of rests) { const X = at(r.t); if (X < -40 || X > w + 40) continue; const g = r.d * v >= 3.9 ? 'rest1' : r.d * v >= 2 ? 'rest2' : r.d * v >= 1 ? 'rest4' : r.d * v >= .5 ? 'rest8' : 'rest16'; put(g, X, r.d * v >= 3.9 ? 6 : 4, S.faint); if ([6, 3, 1.5, .75].includes(r.d * v)) put('dot', X + sp * 1.7, 5, S.faint); }
      let saw = -1e9; for (const n of N) {
        if (at(n.t + n.d) < -60 || at(n.t) > w + 60) continue;
        const s = spell(n.m, key, high, n.bend), abs = k * o.beats + n.t, on = this.beat >= Math.max(abs, this.o.wait ?? abs) - .02 && this.beat < abs + n.d - .04, col = on ? S.red : n.mine ? S.mineInk : n.grey ? S.faint : S.ink, P = this.pieces(n.t, n.d), up = held.get(n) ?? s.step < 4;
        if (o.still && on) { c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = S.hot; c.beginPath(); c.roundRect(at(n.t) - 4, 3, Math.max(26, n.d * this.px - 2), this.hb - 6, 5); c.fill(); c.restore(); }      // the note that sounds lights up on the standing sheet
        P.forEach((q, i) => {
          const X = at(q.t) + ox, hw = 1.18 * sp, len = q.d * v, head = len >= 3.9 ? 'whole' : len >= 2 ? 'half' : 'black';
          c.fillStyle = S.faint; for (let l = -2; l >= s.step; l -= 2) c.fillRect(X - 4, y(l) - .6, hw + 8, 1.3); for (let l = 10; l <= s.step; l += 2) c.fillRect(X - 4, y(l) - .6, hw + 8, 1.3);
          if (signs.has(n) && !i) put(signs.get(n), X - sp * 1.25, s.step, col);
          put(head, X, s.step, col);
          if (len < 3.9 && !held.has(n)) { const sx = up ? X + hw - 1.3 : X, end = s.step + (up ? 7 : -7); c.fillStyle = col; c.fillRect(sx, Math.min(y(s.step), y(end)), 1.4, sp * 3.5); if (len < 1) put((len < .5 ? 'flag16' : 'flag8') + (up ? 'u' : 'd'), sx, end, col); }
          if ([6, 3, 1.5, .75, .375].includes(len)) put('dot', X + hw + sp * .4, s.step % 2 ? s.step : s.step + 1, col);
          if (!i && n.on) { const dir = up ? 1 : -1, Y = y(s.step) + dir * sp; c.strokeStyle = col; c.lineWidth = 1.6; c.beginPath(); c.moveTo(X - sp * 2.6, Y + dir * sp * .7); c.quadraticCurveTo(X - sp, Y + dir * sp * .8, X + 3, Y); c.stroke(); }      // this note began on the line above
          if (i) { const X1 = at(P[i - 1].t) + ox + hw * .7, dir = up ? 1 : -1, Y = y(s.step) + dir * sp; c.strokeStyle = col; c.lineWidth = 1.6; c.beginPath(); c.moveTo(X1, Y); c.quadraticCurveTo((X1 + X) / 2, Y + dir * sp * .9, X + 3, Y); c.stroke(); }
        });
        if (o.spelled) { const X = at(n.t) + cx; c.fillStyle = n.on && !on ? S.faint : col; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const f = fit.get(n) || {name: n.d < .9 ? 21 : 28, letter: n.d < .9 ? 15 : 18, off: 0}; c.font = `800 ${f.name}px ${S.font}`; c.fillText(sing(n.m, o.home, n.bend), X - f.off, h + 24); if (f.letter) { c.font = `700 ${f.letter}px ${S.text}`; c.fillText(s.name, X, h + 45); } if (o.saws && X - saw > 36) { if (n.grey) c.globalAlpha = .4; this.saw(c, X, h + 52, this.o.sawH || 68, n.m, on, n.mine); c.globalAlpha = 1; saw = X; } }
        const mk = pr?.marks?.filter(m => m.t >= n.t - .01 && m.t < n.t + n.d - .01) || []; for (const m of mk) { const X = at(m.t) + ox + sp * (m.k !== 'hold' && !up && s.step < 5 ? -1.3 : .6), low = s.step < 2; c.fillStyle = S.ink; c.strokeStyle = S.ink;
          if (m.k === 'hold') { const Y = Math.min(y(10), y(s.step + (up ? 8.5 : 2.5))); c.lineWidth = 2; c.beginPath(); c.arc(X, Y, sp * .95, Math.PI, 0); c.stroke(); c.beginPath(); c.arc(X, Y - sp * .22, sp * .2, 0, 7); c.fill(); }
          else { c.font = `italic 700 ${sp * 1.7}px Georgia, "Times New Roman", serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(m.k, X, low ? y(10.5) : y(-3.4)); } }
        if (this.wobbly(n) && !pr) { const Y = Math.min(y(10.5), y(s.step + (up ? 9 : 2))), X = at(n.t) + sp * 1.6, E = at(n.t + n.d) - sp * 1.6; c.strokeStyle = S.red; c.lineWidth = 2; c.beginPath(); for (let x = X; x < E; x += 2) c.lineTo(x, Y + Math.sin((x - X) / 3.4) * 2.6); c.stroke(); }
      }
    }
    if (pr) for (const k of this.copies()) for (const G of groups) this.beam(c, G, {sp, y, x: n => this.x(k * o.beats + n.t) + ox, up: held.get(G[0]), step: n => spell(n.m, key, high, n.bend).step, v, on: n => { const a = k * o.beats + n.t; return this.beat >= a - .02 && this.beat < a + n.d - .04; }});
    if (o.still && o.shut && !o.last && o.beats % o.bar) { c.fillStyle = S.ink; c.fillRect(this.x(o.beats) + this.tail - sp * .2, y(8), 1.4, sp * 4); }      // the bar ends with this line
    if (o.still && o.last && o.beats % o.bar) { const X = this.x(o.beats) + this.tail - sp * (this.tail ? .3 : .9); c.fillStyle = S.ink; c.fillRect(X - 3, y(8), 3.5, sp * 4); c.fillRect(X - 7, y(8), 1.4, sp * 4); }
    if (!o.notes.length && o.sheetEmpty) { c.fillStyle = S.ink; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `700 ${w < 520 ? 17 : 20}px ${S.text}`; c.fillText(o.sheetEmpty, this.x0 + 14, 18); }
    this.fade(c, this.hb, S.paper);
    /* one word per time round, riding along with the note it is about. A second one waits its turn behind the first. */
    if (o.words && own) { this.words ||= this.events(); let after = -1e9; for (const k of this.copies()) {
      const e = this.words[k % (this.words.length || 1)]; if (!e) break;
      c.font = `700 ${w < 520 ? 17 : 20}px ${S.text}`; c.textAlign = 'left'; c.textBaseline = 'middle';
      const at = t => this.x(k * o.beats + t), T = WORDS[e.w], tw = c.measureText(T).width, X = Math.max(at(e.t), after), H = w < 520 ? 24 : 28; after = X + tw + 34;
      if (X < w && X + tw > 0) { c.fillStyle = S.red; c.fillRect(X - 8, 5, tw + 16, H); c.fillStyle = '#fff'; c.fillText(T, X, 5 + H / 2 + 1); }
      if (e.w === 'phrase') { const Z = o.notes.filter(n => n.t < e.t + 2 * o.bar).at(-1), A = at(e.t); c.strokeStyle = S.red; c.lineWidth = 2; c.beginPath(); c.moveTo(A, y(11)); c.quadraticCurveTo((A + at(Z.t)) / 2, y(13.4), at(Z.t) + sp, y(11)); c.stroke(); }
    } }
    /* the clef and the key stay put on the left */
    const n = Math.abs(key.n), cw = sp * (3.6 + n * 1.05) + 6; c.fillStyle = S.paper; c.fillRect(0, 0, cw, this.hb);
    const fade = c.createLinearGradient(cw, 0, cw + 14, 0); fade.addColorStop(0, S.paper); fade.addColorStop(1, 'rgba(233,236,236,0)'); c.fillStyle = fade; c.fillRect(cw, 0, 14, this.hb);
    if (o.saws) { c.fillStyle = S.ink; c.font = `700 13px ${S.text}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; ['Bow', 'about', 'here'].forEach((s, i) => c.fillText(s, 5, h + (this.o.sawH ? 62 + i * 14 : 74 + i * 15))); }
    c.fillStyle = S.faint; for (let i = 0; i < 5; i++) c.fillRect(0, y(i * 2) - .6, cw + 14, 1.2);
    if (pr?.time) { c.fillStyle = S.ink; c.font = `800 ${sp * 2.5}px ${S.font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; pr.time.forEach((d, i) => c.fillText(d, cw + 7, y(i ? 1.8 : 5.8))); }
    put('clef', sp * .6, 2); if (high) { c.fillStyle = S.ink; c.font = `italic 700 ${sp * 1.5}px ${S.text}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('8', sp * 2, y(12.4)); } const spots = key.n > 0 ? [8, 5, 9, 6, 3, 7] : [4, 7, 3, 6, 2, 5]; for (let i = 0; i < n; i++) put(key.n > 0 ? 'sharp' : 'flat', sp * (3.5 + i * 1.05), spots[i]);
  }
  drag(el) {
    let s = null; el.style.touchAction = 'pan-y';
    el.addEventListener('pointerdown', e => { s = {x: e.clientX, b: this.beat, moved: false}; });
    el.addEventListener('pointermove', e => { if (!s || this.playing || !this.o.onScrub) return; const dx = e.clientX - s.x; if (Math.abs(dx) > 6) { s.moved = true; try { el.setPointerCapture(e.pointerId); } catch {} } if (s.moved) this.o.onScrub(Math.max(0, Math.min(this.o.beats, s.b - dx / this.px))); });
    const end = e => { if (s && !s.moved && e.type === 'pointerup' && this.o.onTap) this.o.onTap(el === this.a ? this.hit(e) : this.hitX(e)); s = null; };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  hitX(e) { const x = e.clientX - this.el.getBoundingClientRect().left, t = mod(this.beat + (x - this.x0) / this.px, this.o.beats); return this.o.notes.findIndex(n => t >= n.t && t < n.t + n.d); }
  hit(e) { const i = this.hitX(e); if (i < 0 || this.both) return i; const {lo, row} = this.fit(), y = e.clientY - this.a.getBoundingClientRect().top, ny = this.ha - (this.o.notes[i].m - this.o.home - lo) * row; return Math.abs(y - ny) < 30 ? i : -1; }
}
Object.assign(SongRoll, {tune, guide, sing, midi, number, spell, keyOf, SCALES});
window.SongRoll = SongRoll;
})();

/* SawRoll: number blocks roll to a "now" line, with the same notes on real sheet music under them. Draws on one canvas, no other files, works offline.
   HTML: <canvas id="roll" style="width:100%;height:172px" aria-hidden="true"></canvas>
   const bar=SawRoll(document.getElementById('roll'));
   A) in step with your own player: bar.load(frames,lowHz); then for each frame, as it starts: bar.frame(frame,msItLasts); bar.stop() at the end.
      frame = {b:'3', t:2 (beats), v:4/12 (height, half steps above the low note / 12), c:'you' for yellow, glide:1 for a slide, m:'Listen', s:''}. s:'the low one' marks low 5 and low 6.
   B) on its own clock, for loops: bar.notes([{t:0,d:1,n:3,you:0,wob:0},...],lowHz,beatMs,{loop:totalBeats}). n = 1 to 8, or 'L5','L6','L7'. wob:1 draws a wobble (vibrato) line. Times in beats.
      bar.at(beats) moves it to follow a sound or video clock instead: call it often with the current beat.
   Reduced motion: moves note by note, not smoothly. Only for tunes that are free to use; never feed it a song that is still under copyright. */
const SawRoll=(canvas,opt={})=>{/* colours come from look.css (--roll-...); without it, the first colours stay */
const css=getComputedStyle(canvas),seen={},tint=(n,d)=>seen[n]??=css.getPropertyValue(n).trim()||d;
const still=opt.still??matchMedia('(prefers-reduced-motion:reduce)').matches;
/* rolling bar: blocks roll to the "now" line, with the same notes written on real music lines under them */
const DG={1:0,2:2,3:4,4:5,5:7,6:9,7:11,8:12},KEYS=[[0,0],[1,-5],[1,2],[2,-3],[2,4],[3,-1],[4,-6],[4,1],[5,-4],[5,3],[6,-2],[6,5]];
const CLEF=new Path2D('M434 -2Q464 103 464 170Q464 223 427 257Q390 291 337 291Q287 291 250 262Q213 232 213 190Q213 160 234 134Q254 107 284 107Q313 107 332 128Q350 150 350 178Q350 240 280 240Q298 268 338 268Q353 268 368 264Q384 259 401 248Q418 237 428 214Q439 190 439 157Q439 136 411 6Q389 12 356 12Q259 12 190 -60Q120 -132 120 -232Q120 -267 132 -303Q143 -339 158 -366Q172 -394 200 -428Q229 -463 248 -484Q268 -504 303 -539Q280 -621 280 -689Q280 -779 313 -840Q346 -900 379 -900Q389 -900 402 -887Q414 -874 426 -851Q438 -828 446 -790Q455 -753 455 -710Q455 -551 342 -447L368 -329Q384 -332 397 -332Q458 -332 500 -282Q542 -233 542 -162Q542 -44 434 -2ZM426 -746Q426 -801 394 -801Q358 -801 333 -748Q308 -695 308 -630Q308 -588 321 -557Q359 -580 392 -640Q426 -699 426 -746ZM498 -128Q498 -183 466 -216Q434 -249 383 -249L428 -23Q498 -52 498 -128ZM407 -17 361 -247Q334 -241 312 -214Q289 -187 289 -158Q289 -143 295 -128Q301 -114 310 -104Q318 -94 327 -86Q336 -78 342 -74Q348 -71 348 -71L340 -66Q307 -75 278 -106Q248 -137 248 -184Q248 -231 278 -270Q307 -310 343 -323L325 -430Q168 -299 168 -177Q168 -104 223 -55Q278 -6 348 -6Q365 -6 407 -17Z'),FLAT=new Path2D('M222 -441Q275 -441 302 -408Q329 -375 329 -317Q329 -273 300 -234Q270 -195 192 -117Q115 -39 56 34V-783L99 -802V-402Q148 -441 222 -441ZM232 -308Q232 -373 183 -373Q159 -373 134 -358Q110 -344 99 -319V-87Q159 -155 196 -214Q232 -274 232 -308Z'),SHARP=new Path2D('M365 -24 319 -6V193L275 209V10L138 63V262L94 279V80L50 96V0L94 -17V-262L50 -245V-341L94 -358V-589L138 -606V-376L275 -429V-659L319 -675V-446L365 -464V-366L319 -348V-104L365 -122ZM275 -88V-332L138 -279V-34Z');
/* a scale number is written as a real note: the page's low note decides the key */
const scoreOf=(f,hz)=>{if(f.k||f.v==null)return null;let n,st=Math.round(f.v*12),sharp=0;const exact=Math.abs(f.v*12-st)<.01,low=f.s==='the low one',num=/^[1-8]$/.test(f.b);
 if(num){n=+f.b;if(!exact)st=DG[n]}else{if(!exact)return null;n=+Object.keys(DG).find(k=>DG[k]===st);if(!n&&st===1){n=1;sharp=1}if(!n)return null}
 const ton=Math.round(69+12*Math.log2(hz/440))+st-DG[n]-sharp+(low?12:0),pc=((ton%12)+12)%12,[let_,sig]=KEYS[pc],oct=Math.floor((ton-pc)/12)-1;if(sharp&&[1,3,6,8,10].includes(pc))return null;
 return {pos:let_+7*oct+n-1-(low?7:0)-30,sig,sharp}};
const layRoll=(fr,hz)=>{let t=0,pv=null;const B=[];for(const f of fr){const note=f.v!=null&&f.b!=='Let it fade'&&f.b!=='STOP'&&!(f.k&&f.s!=='bow')&&f.m!=='Get ready';
 if(note){let d=f.t;if(f.k)d=.9;B.push({t,d,v0:f.glide&&pv!=null?pv:f.v,v1:f.v,b:/^[1-8]$/.test(f.b)&&!f.k?f.b:'',you:f.c==='you',n:scoreOf(f,hz)})}
 pv=f.v!=null?f.v:pv;t+=f.t}return B};

let roll=null,rollA=0;
const drawRoll=()=>{const c=canvas,W=c.clientWidth||340,H=c.clientHeight||170,q=Math.min(3,window.devicePixelRatio||1);if(c.width!==Math.round(W*q)){c.width=Math.round(W*q);c.height=Math.round(H*q)}
 const g=c.getContext('2d');if(!g||!roll)return;g.setTransform(q,0,0,q,0,0);const L=Math.round(H*.48),X=96,PX=Math.max(40,Math.min(64,W/8)),now=roll.at+Math.min(1,(performance.now()-roll.p)/roll.ms)*roll.d,x=t=>X+(t-now)*PX;
 g.fillStyle=tint('--roll-ground','#2a0710');g.fillRect(0,0,W,L);g.fillStyle=tint('--roll-paper','#fffdf6');g.fillRect(0,L,W,H-L);
 const Y=v=>L-12-v*(L-26),sp=(H-L)/11,S0=L+(H-L)/2+2*sp,PY=p=>S0-p*sp/2;
 g.strokeStyle='rgba(255,255,255,.13)';g.lineWidth=1;for(let i=0;i<5;i++){const y=Y(i/4);g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
 g.strokeStyle=tint('--roll-staff','#5b5048');for(let i=0;i<5;i++){g.beginPath();g.moveTo(0,PY(i*2));g.lineTo(W,PY(i*2));g.stroke()}
 const vis=roll.B.filter(b=>x(b.t+b.d)>-20&&x(b.t)<W+20);
 for(const b of vis){const a=x(b.t)+1,z=x(b.t+b.d)-2,y0=Y(b.v0),y1=Y(b.v1),live=b.t<=now&&now<b.t+b.d,past=b.t+b.d<=now,h=8;g.globalAlpha=past?.35:1;g.fillStyle=b.you?tint('--roll-you','#ffd02e'):tint('--roll-note','#fff');
  if(b.v0===b.v1){g.beginPath();g.rect(a,y0-h,Math.max(4,z-a),h*2);g.fill()}else{const m=a+Math.min(PX,(z-a)*.6);g.beginPath();g.moveTo(a,y0-h);g.lineTo(m,y1-h);g.lineTo(z,y1-h);g.lineTo(z,y1+h);g.lineTo(m,y1+h);g.lineTo(a,y0+h);g.closePath();g.fill()}
  if(live){g.lineWidth=2.5;g.strokeStyle=tint('--roll-now','#ff7a4d');g.strokeRect(a,Math.min(y0,y1)-h,Math.max(4,z-a),Math.abs(y0-y1)+h*2)}
  if(b.b&&z-a>12){g.fillStyle='#2a1216';g.font='700 15px system-ui,sans-serif';g.textAlign='left';g.textBaseline='middle';g.fillText(b.b,Math.max(a+4,Math.min(z-12,4)),y1+1)}
  if(b.wob&&z-a>20){g.strokeStyle=tint('--roll-wob','#a8172b');g.lineWidth=2;g.beginPath();for(let q=a+20;q<z-4;q+=2)g.lineTo(q,y1+Math.sin((q-a)/3.2)*3.5);g.stroke()}
  if(b.n){const col=b.you?tint('--roll-wob','#a8172b'):tint('--roll-ink','#1d1512'),N=(t0,d,tie)=>{const hx=x(t0)+sp,hy=PY(b.n.pos),open=d>=2,whole=d>=4,p=b.n.pos;g.fillStyle=g.strokeStyle=col;g.lineWidth=1.2;
    for(let l=-2;l>=p;l-=2){g.beginPath();g.moveTo(hx-sp*1.1,PY(l));g.lineTo(hx+sp*1.1,PY(l));g.stroke()}for(let l=10;l<=p;l+=2){g.beginPath();g.moveTo(hx-sp*1.1,PY(l));g.lineTo(hx+sp*1.1,PY(l));g.stroke()}
    g.beginPath();g.ellipse(hx,hy,sp*.68,sp*.48,-.35,0,7);if(open){g.lineWidth=2;g.stroke()}else g.fill();
    if(!whole){const up=p<4,sx=hx+(up?1:-1)*sp*.62,ey=hy+(up?-1:1)*sp*3.3;g.lineWidth=1.6;g.beginPath();g.moveTo(sx,hy);g.lineTo(sx,ey);g.stroke();if(d<1){g.beginPath();g.moveTo(sx,ey);g.quadraticCurveTo(sx+sp*1.3,ey+(up?1:-1)*sp*.9,sx+sp*.7,ey+(up?1:-1)*sp*2);g.lineWidth=2;g.stroke()}}
    if(d===1.5||d===3||d===6){g.beginPath();g.arc(hx+sp*1.25,hy-(p%2?0:sp*.3),sp*.2,0,7);g.fill()}
    if(tie){g.lineWidth=1.6;g.beginPath();g.moveTo(hx,hy+sp*.8);g.quadraticCurveTo((hx+x(tie)+sp)/2,hy+sp*1.7,x(tie)+sp,hy+sp*.8);g.stroke()}};
   if(b.n.sharp){g.fillStyle=col;g.save();g.translate(x(b.t)-sp*.9,PY(b.n.pos)+sp*.8);g.scale(sp/480,sp/480);g.fill(SHARP);g.restore()}
   if(b.d>4&&b.d!==6){N(b.t,4,b.t+4);N(b.t+4,b.d-4)}else N(b.t,b.d)}
  g.globalAlpha=1}
 /* clef and key stay put on the left */
 const next=roll.B.find(b=>b.n&&b.t+b.d>now)||roll.B.findLast?.(b=>b.n);g.fillStyle=tint('--roll-paper','#fffdf6');g.fillRect(0,L,X-14,H-L);g.strokeStyle=tint('--roll-staff','#5b5048');g.lineWidth=1;for(let i=0;i<5;i++){g.beginPath();g.moveTo(0,PY(i*2));g.lineTo(X-14,PY(i*2));g.stroke()}
 g.fillStyle=tint('--roll-ink','#1d1512');const gl=(P,X0,Y0,k)=>{g.save();g.translate(X0,Y0);g.scale(k,k);g.fill(P);g.restore()};gl(CLEF,2,PY(2)-0,sp/168);
 if(next){const s=next.n.sig,ps=s>0?[8,5,9,6,3,7,4]:[4,7,3,6,2,5,1];for(let i=0;i<Math.abs(s);i++)gl(s>0?SHARP:FLAT,33+i*sp*.95,PY(ps[i])+(s>0?sp*.95:sp*.45)*.0+(s>0?sp*1.0:0)+(s>0?0:sp*.5),sp/(s>0?480:330))}
 g.fillStyle=tint('--roll-now','#ff7a4d');g.fillRect(X-1.5,0,3,H)};
const spin=()=>{cancelAnimationFrame(rollA);if(!roll)return;if(roll.loop){const n=(performance.now()-roll.p0)/roll.beat%roll.loop;roll.at=still?Math.floor(n):n;roll.d=0}drawRoll();if(!still||roll.loop)rollA=requestAnimationFrame(spin)};
const midOf=hz=>Math.round(69+12*Math.log2(hz/440));
return {
 load(fr,hz){roll={B:layRoll(fr,hz),at:0,p:performance.now(),ms:1,d:0};spin()},
 frame(f,ms){if(!roll)return;roll.at+=roll.d;roll.p=performance.now();roll.ms=ms;roll.d=f.t;if(still)drawRoll()},
 notes(N,hz,beat,o={}){const S=n=>/^L/.test(n)?DG[n[1]]-12:DG[n],lo=Math.min(0,...N.map(x=>S(String(x.n)))),span=Math.max(12,...N.map(x=>S(String(x.n))-lo)),ton=midOf(hz)-lo,pc=((ton%12)+12)%12,[L_,sig]=KEYS[pc],oct=Math.floor((ton-pc)/12)-1;
  const one=(x,off)=>{const k=String(x.n),low=/^L/.test(k),n=+k.replace('L',''),v=(S(k)-lo)/span;return {t:x.t+off,d:x.d,v0:v,v1:v,b:String(n),you:!!x.you,wob:x.wob,n:{pos:L_+7*oct+n-1-(low?7:0)-30,sig}}};
  const B=o.loop?[-1,0,1].flatMap(r=>N.map(x=>one(x,r*o.loop))):N.map(x=>one(x,0));roll={B,at:0,p:performance.now(),ms:1,d:0,loop:o.loop,beat,p0:performance.now()};spin()},
 at(b){if(roll){roll.loop=0;roll.at=b;roll.d=0;drawRoll()}},
 stop(){roll=null;cancelAnimationFrame(rollA)},
 draw:drawRoll}};
