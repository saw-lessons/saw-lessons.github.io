/* songs-data.js: to add a song, copy this one entry, fill it in, done. Nothing else needs to change.

  {name: 'Song', by: 'Band', bpm: 120, key: 'Em', video: 'YouTubeId00', parts: [
    {name: 'Intro',  start: 0,  stop: 15, look: 'the guitar'},
    {name: 'Chorus', start: 60, stop: 90, look: 'the voice', role: 'Singing part'}]},

   Songs under copyright: names, speed, key, part names and times ONLY. Never their notes, words, tab or art.
   bpm = beats a minute. key = like C, F#, Bb, Em, 'D dorian'. The page counts every song from its do, the home note of the matching major key, so it is always do re mi fa sol la ti: Em and G use the same notes. keyRough: true = nobody is sure of the key.
   video = an upload on the band's own YouTube channel: the album sound where the music video is cut differently. Leave it out if there is none.
   start, stop = seconds in that video; leave them out while they are not known. look = what to listen for. role = 'Singing part' or 'Backing part'. Intro first.
   Only if needed: bar = beats in a bar when it isn't 4. id = its link, songs.html#id (made from the name otherwise; never change one, people's notes hang on it). rough: true = the times are rough.
     film = the music video, used only if the first one will not play; filmLag = seconds it runs later, left out when it is cut differently and can't loop.
     score = {at: 'user-number/scores/number', by: 'who wrote it', bars: {intro: 1}}: a sheet in MuseScore's own window. Its notes are never copied here.
       bars = the bar each part starts on; the page works out where it stops. A shortened sheet needs both ends: '4 to 5'. [1, 32] = starts on 1, stops by 32
       first = the second of the video where its bar 1 is, only if it follows the record bar for bar: then no bars are needed
       bar = beats in a bar of the sheet, pulse = how much faster its BPM counts, key = its key, only when they differ from the song's. not = parts that are not on it, low: true = it is written in the low clef
     easy = id of the part to start on. easyScore = a second, easier sheet for Beginner, same shape as score.
     A part can have its own key, when the song changes key, its own bpm, when it speeds up, and its own video and by (another band's version), and watch: true when it is only for watching: no Try it.
     bars = how long a part is, when start and stop don't come to whole bars. uneven: true = its bars are not all the same length: no bar lines, and the page counts its beats instead.
     tune (free-to-use songs only) fills the bar from the start, with bars = how long it is. */
window.SONGS = [
  {id: 'engel', name: 'Engel', by: 'Rammstein', bpm: 96.05, key: 'D dorian', video: 'x2rQzv8OWEY',
    score: {at: '32309745/scores/5631525', by: 'derpyditzydoo', bars: {whistle: 1}}, parts: [
    {id: 'whistle', name: 'Intro whistle', start: 0, stop: 20, look: 'just whistling'},
    {id: 'high', name: 'High voice', start: 59.97, stop: 75, look: 'the high singer', role: 'Singing part'},
    {id: 'both', name: 'Whistle in the chorus', start: 142.43, stop: 162.4, look: 'the whistle over the chorus', role: 'Backing part'},
    {id: 'wild', name: 'Wild whistle', start: 232.38, stop: 252.4, look: 'the whistle on its own, hardest'}]},
  {id: 'ich-tu-dir-weh', name: 'Ich tu dir weh', by: 'Rammstein', bpm: 110, key: 'Dm', video: '6HGwX-nk7tc', film: 'IxuEtL7gxoM', parts: [
    {id: 'intro', name: 'Intro', start: 0, stop: 35, look: 'quick rippling keyboard'},
    {id: 'slow', name: 'Slow keyboard tune', start: 205, stop: 222, look: 'a few huge long notes, easiest', role: 'Backing part'},
    {id: 'chorus', name: 'Chorus', start: 105, stop: 122, look: 'the sung chorus', role: 'Singing part'}]},
  {id: 'white-christmas', name: 'White Christmas', by: 'Bing Crosby', bpm: 96, key: 'A', video: 't_xq3Bj_tas', rough: true,
    score: {at: '28416909/scores/7201833', by: 'SadieKing27', key: 'G', bars: {verse: 1}}, parts: [
    {id: 'intro', name: 'Intro', start: 0, stop: 12, look: 'before the voice'},
    {id: 'verse', name: 'First verse', start: 12, stop: 52, look: 'the voice', role: 'Singing part'},
    {id: 'metal', name: 'Metal version', by: 'Leo Moracchioli', video: 'QWIaAbh4bLk', start: 0, stop: 159, watch: true}]},
  /* the 1966 record. Its id has -record so that notes tapped to the TV soundtrack, which was here before, stay saved under the old id and don't play against this one */
  {id: 'mr-grinch-record', name: 'Mr. Grinch', by: 'Thurl Ravenscroft', bpm: 103, key: 'Gm', video: 'cGSneujgGT8',
    score: {at: '38235231/scores/5354106', by: 'Unregistered_user', key: 'D minor'}, parts: [
    {id: 'start', name: 'The start', start: 4, stop: 32, look: 'the original, the first verse'},
    {id: 'metal', name: 'Dark and bluesy', by: 'Small Town Titans', video: '-cUz-zAATNI', start: 0, stop: 282, watch: true}]},
  {id: 'carol-of-the-bells', name: 'Carol of the Bells', by: 'Leontovych', free: true, bpm: 144, bar: 3, key: 'Bm', parts: [
    {id: 'bells', name: 'The famous bit', bars: 4, role: 'Quick', tune: '1 L7:.5 1:.5 L6 1 L7:.5 1:.5 L6 1 L7:.5 1:.5 L6 1 L7:.5 1:.5 L6'},
    {id: 'long', name: 'Long notes', bars: 4, role: 'Backing part', tune: 'L6:3 L5:3 L4:3 L3:3'},
    {id: 'higher', name: 'Same shape, higher', bars: 4, tune: '3 2:.5 3:.5 1 3 2:.5 3:.5 1 3 2:.5 3:.5 1 3 2:.5 3:.5 1'},
    {id: 'big', name: 'The big one', bars: 4, tune: '6 6:.5 6:.5 5:.5 4:.5 3 3:.5 3:.5 2:.5 1:.5 2 2:.5 2:.5 3:.5 2:.5 L6 L6:.5 L6:.5 L6'},
    {id: 'metal', name: 'Metal version', by: 'August Burns Red', video: 'lanzeMEEgYM', start: 0, stop: 168, watch: true}]},
  {id: 'three-ships', name: 'I Saw Three Ships', by: 'Old English carol', free: true, bpm: 210, bar: 6, key: 'D', parts: [
    {id: 'start', name: 'I saw three ships', bars: 3, bpm: 120, role: 'Easy start', print: {value: .5, beam: 3}, tune: 'r:5 L5 1:2 1 2:2 3 5:2 3 2:2 r'},
    {id: 'morning', name: 'The end: in the morning', bars: 3, bpm: 160, print: {value: .5, beam: 3}, tune: 'r:5 4 3:2 1 1 2 3 2:3 1:2 r'},
    {id: 'whole', name: 'The whole tune', bars: 9, print: {value: .5, beam: 3}, tune: 'r:5 L5 1:2 1 2:2 3 5:2 3 2:2 4 3:2 1 1:2 3 2:2 L7 L5:2 L5 1:2 1 2:2 3 5:2 3 2:2 4 3:2 1 1 2 3 2:3 1:2 r'}]},
  {id: 'jingle-bell-rock', name: 'Jingle Bell Rock', by: 'Bobby Helms', bpm: 120, key: 'D', video: 'Gqwk7uR1BI8', easy: 'middle', parts: [
    {id: 'intro', name: 'Intro', start: 0, stop: 8, look: 'the electric guitar, before any singing. Guitar takes this one', role: 'Backing part', rough: true},
    {id: 'verse', name: 'Verse', start: 6, stop: 24, look: 'the tune everybody knows. The voice comes in just before 0:08', role: 'Singing part', rough: true},
    {id: 'middle', name: 'Middle part', start: 38, stop: 56, look: 'the tune changes and climbs. The voice comes in just after 0:39', role: 'Singing part', rough: true},
    {id: 'spoons', name: 'Spoons along', start: 8, stop: 40, look: 'a friend on spoons: count 1, 2, 3, 4 and tap on 2 and 4, one tap a second', role: 'Backing part', rough: true}]},
  {id: 'enter-sandman', name: 'Enter Sandman', by: 'Metallica', bpm: 123, key: 'Em', video: 'CD-E-LDc384', film: '2bZPb025Wjw', filmLag: 0,
    easyScore: {at: '29946976/scores/7755122', by: 'Lacey McNamara', bars: {intro: '1 to 4'}},
    score: {at: '24350591/scores/7011043', by: 'James Anderson', bars: {intro: '1 to 8'}}, parts: [
    {id: 'intro', name: 'Intro riff', start: 0, stop: 23.41, look: 'one clean guitar, round and round', role: 'Backing part'},
    {id: 'chorus', name: 'Chorus', start: 93.66, stop: 107.32, look: 'the sung chorus', role: 'Singing part'},
    {id: 'heavy', name: 'Heavy riff', start: 54.63, stop: 70.24, look: 'the whole band. Guitar takes this one', role: 'Backing part'}]},
  {id: 'iron-man', name: 'Iron Man', by: 'Black Sabbath', bpm: 70, key: 'Em', video: 'pOfBdvuky1s', parts: [
    {id: 'riff', name: 'The riff', start: 27, stop: 41, look: 'the big slow guitar riff'},
    {id: 'verse1', name: 'Verse 1', start: 41, stop: 54, bpm: 75, look: 'the voice sings the same tune as the riff', role: 'Singing part'},
    {id: 'growl', name: 'The growl before it', start: 7, stop: 27, bpm: 64, look: 'the guitar bends slowly, a good slide for a saw', role: 'Backing part'}]},
  {id: 'smoke-on-the-water', name: 'Smoke on the Water', by: 'Deep Purple', bpm: 114, key: 'Gm', video: '1L3XxUxEb6U', parts: [
    {id: 'riff', name: 'The riff', start: 0, stop: 16.84, look: 'the guitar all alone, the riff twice'},
    {id: 'chorus', name: 'Chorus', start: 84.21, stop: 96.84, look: 'the sung title', role: 'Singing part', rough: true}]},
  {id: 'seven-nation-army', name: 'Seven Nation Army', by: 'The White Stripes', bpm: 123, key: 'Em', video: 'LqE0H-dYHlo', film: '0J2QdDbelmY', parts: [
    {id: 'riff', name: 'The riff', start: 0, stop: 7.8, look: 'the low guitar all alone, the riff twice'},
    {id: 'loud', name: 'The loud riff', start: 50.73, stop: 66.34, look: 'the same riff, loud, whole band', role: 'Backing part', rough: true}]},
  {id: 'in-a-gadda-da-vida', name: 'In-A-Gadda-Da-Vida', by: 'Iron Butterfly', bpm: 119, key: 'Dm', video: 'hNBgEirKxq8', parts: [
    {id: 'riff', name: 'The riff', start: 8.87, stop: 25, look: 'bass first, then the guitar joins in on the same riff', rough: true},
    {id: 'verse1', name: 'Verse 1', start: 25, stop: 41.13, look: 'the voice, with the riff going round under it', role: 'Singing part', rough: true}]},
  {id: 'bohemian-rhapsody', name: 'Bohemian Rhapsody', by: 'Queen', bpm: 72, key: 'Bb', video: 'fJ9rUzIMcZQ', easy: 'ballad', parts: [
    {id: 'intro', name: 'Intro', start: 1, stop: 16, bars: 4.5, uneven: true, look: 'only voices, until the piano comes in', role: 'Singing part', rough: true},
    {id: 'ballad', name: 'Slow ballad', start: 57, stop: 83.67, look: 'one voice and a piano, slow', role: 'Singing part', rough: true},
    {id: 'solo', name: 'Guitar solo', key: 'Eb', start: 157.33, stop: 184, look: 'the guitar sings the tune, slow and high', rough: true},
    {id: 'opera', name: 'Opera bit', key: 'A', start: 184, stop: 211.04, bpm: 142, look: 'plinking piano, then a crowd of voices from about 3:07', role: 'Singing part', rough: true},
    {id: 'heavy', name: 'Heavy part', key: 'Eb', start: 249, stop: 262.91, bpm: 138, look: 'the big guitar riff, with singing coming in over it at 4:16. Guitar takes this one', role: 'Backing part', rough: true}]},
  {id: 'sound-of-silence', name: 'The Sound of Silence', by: 'Disturbed', bpm: 83, key: 'F#m', video: 'u9Dg-g7t2l4', easy: 'verse1',
    easyScore: {at: '1435401/scores/4823572', by: 'Esdras de Souza', bars: {intro: '1 to 3', verse1: '4 to 18'}},
    score: {at: '27236922/scores/5247735', by: 'Jonathan Humphries', bars: {verse1: '4 to 19', verse2: '20 to 35', verse3: '36 to 51', verse4: '52 to 66', verse5: '67 to 84'}}, parts: [
    {id: 'intro', name: 'Intro', start: 13, stop: 21.7, look: 'the piano alone'},
    {id: 'verse1', name: 'Verse 1, very low', start: 21.7, stop: 65.1, look: 'the voice, down low', role: 'Singing part'},
    {id: 'verse2', name: 'Verse 2, still low', start: 65.6, stop: 109, look: 'the lowest note. The guitar joins in', role: 'Singing part'},
    {id: 'verse3', name: 'Verse 3, it climbs', start: 108.9, stop: 151.3, bpm: 85, look: 'the voice jumps up high', role: 'Singing part'},
    {id: 'verse4', name: 'Verse 4, big', start: 151.3, stop: 191.9, bpm: 88.7, look: 'loud and high', role: 'Singing part'},
    {id: 'verse5', name: 'Verse 5, the big ending', start: 191.9, stop: 239, bpm: 88.7, look: 'high all the way, then one long note', role: 'Singing part'},
    {id: 'strings', name: 'Strings', start: 108.9, stop: 151.3, bpm: 85, look: 'long held notes under the voice', role: 'Backing part'}]},
  {id: 'radio', name: 'Radio', by: 'Rammstein', bpm: 132, key: 'Cm', video: 'xR1cVBlFXIw', parts: [
    {id: 'intro', name: 'Intro', start: 22, stop: 36, look: 'quick keyboard'},
    {id: 'chorus', name: 'Chorus', start: 60, stop: 89, look: 'the sung chorus', role: 'Singing part'},
    {id: 'pulse', name: 'One pulsing note', start: 0, stop: 7, look: 'easy, like a bass', role: 'Backing part'}]},
  {id: 'do-re-mi', name: 'Do-Re-Mi', by: 'The Sound of Music', bpm: 137, key: 'Bb', video: 'drnBMAEA3AM',
    score: {at: '34876540/scores/7320107', by: 'James T. Bartlett', key: 'C', bar: 2, bars: {climb: [1, 32], scale: '35 to 38'}}, parts: [
    {id: 'intro', name: 'Intro', start: 4, stop: 28, look: 'the voice, right from the start'},
    {id: 'climb', name: 'The climb', start: 41, stop: 73, look: 'the tune climbs the scale'},
    {id: 'scale', name: 'The bare scale', start: 122, stop: 132, look: 'bottom to top, partway through'}]},
  {id: 'ohne-dich', name: 'Ohne dich', by: 'Rammstein', bpm: 67, key: 'Dm', video: '60ZFYYqIzIQ', film: 'LIPc1cfS-oQ',
    score: {at: '6901816/scores/5232454', by: 'violinsergio', first: 0}, parts: [
    {id: 'intro', name: 'Intro', start: 0, stop: 14, look: 'slow strings'},
    {id: 'strings', name: 'String tune', start: 143, stop: 172, look: 'strings, no singing', role: 'Backing part'},
    {id: 'chorus', name: 'Chorus', start: 57, stop: 86, look: 'the slow sung chorus', role: 'Singing part'}]},
  {id: 'sonne', name: 'Sonne', by: 'Rammstein', bpm: 75.095, key: 'Dm', video: 'KUZ7jG7BKE8', film: 'StZcUAPRRac',
    score: {at: '56950983/scores/9674356', by: 'DeVoeismehi', key: 'B minor', low: true, bars: {intro: 6, chorus: 18}, not: ['strings']}, parts: [
    {id: 'intro', name: 'Intro', start: 21, stop: 34, look: 'the guitar'},
    {id: 'chorus', key: 'D', keyRough: true, name: 'Chorus', start: 59, stop: 85, look: 'the sung answers, not the counting', role: 'Singing part'},
    {id: 'strings', key: 'D', keyRough: true, name: 'Slow strings', start: 59, stop: 85, look: 'the strings behind the voice', role: 'Backing part'}]},
  {id: 'mein-herz-brennt', name: 'Mein Herz brennt', by: 'Rammstein', bpm: 83, key: 'Dm', video: 'Cp31A_iqoDw', film: 'WXv31OmnKqQ',
    score: {at: '19103911/scores/5038410', by: 'PianoPlayer2004', bars: {intro: 1, chorus: 21, strings: 21}}, parts: [
    {id: 'intro', name: 'Intro', start: 0, stop: 12, look: 'the very start'},
    {id: 'chorus', key: 'Cm', name: 'Chorus', start: 58, stop: 81, look: 'the voice', role: 'Singing part'},
    {id: 'strings', key: 'Cm', name: 'String tune', start: 58, stop: 81, look: 'the strings beside the voice', role: 'Backing part'},
    {id: 'climb', key: 'Cm', keyRough: true, name: 'Slow long notes', start: 104, stop: 127, look: 'the slower part', role: 'Backing part'}]},
  {id: 'dicke-titten', name: 'Dicke Titten', by: 'Rammstein', bpm: 117, key: 'B', keyRough: true, video: 'thJgU9jkdU4',
    score: {at: '101036/scores/30025175', by: 'FakeYourDeath', bars: {intro: 1}, not: ['slow']}, parts: [
    {id: 'intro', name: 'Intro', start: 12, stop: 33, look: 'the quick opening tune'},
    {id: 'slow', name: 'Slow backing tune', start: 65, stop: 81, look: 'long notes behind the voice', role: 'Backing part'},
    {id: 'brass', name: 'Brass tune', start: 161, stop: 177, look: 'the brass out front'}]},
  {id: 'puppe', name: 'Puppe', by: 'Rammstein', bpm: 117, key: 'Bm', keyRough: true, video: 'B2m-QELL2IA', film: 'f1y2Gb7Ori8', filmLag: 0,
    score: {at: '68992804/scores/14019157', by: 'E.T.W', bars: {intro: 5}}, parts: [
    {id: 'intro', name: 'Intro', start: 8, stop: 25, look: 'clean picked guitar'},
    {id: 'verse', name: 'Quiet verse', start: 25, stop: 74, look: 'the quiet singing', role: 'Singing part'}]},
  /* the album song. Its id has -original so that notes tapped to the live version, which was here before, stay saved under the old id and don't play against this one */
  {id: 'freak-on-a-leash-original', name: 'Freak on a Leash', by: 'Korn', bpm: 103, key: 'D', video: 'jRGrNDV2mKc',
    score: {at: '33848784/scores/11062693', by: 'empty_hooks', bars: {intro: '1 to 8', chorus: '33 to 41'}}, parts: [
    {id: 'intro', name: 'Intro', start: 3, stop: 22, look: 'the guitars, before the voice'},
    {id: 'chorus', name: 'Chorus', start: 79, stop: 99, look: 'the sung chorus', role: 'Singing part'}]},
  {id: 'auslaender', name: 'Ausländer', by: 'Rammstein', bpm: 125, key: 'Gm', video: '3eEA6H_y1VI',
    score: {at: '79422322/scores/13036594', by: 'knopka.olk', first: 0}, parts: [
    {id: 'intro', name: 'Intro', start: 0, stop: 15, look: 'the keyboard tune'},
    {id: 'chorus', name: 'Chorus keyboard', start: 88, stop: 119, look: 'the same tune as the intro', role: 'Backing part'}]},
  {id: 'keine-lust', name: 'Keine Lust', by: 'Rammstein', bpm: 138, key: 'Cm', video: 'FK0a6PumJSQ', film: '1M4ADcMn3dA', parts: [
    {id: 'intro', name: 'Intro', start: 0, stop: 14, look: 'slow sliding strings'},
    {id: 'long', name: 'Slow high tune', start: 125, stop: 144, look: 'long notes', role: 'Backing part'}]},
  {id: 'du-hast', name: 'Du hast', by: 'Rammstein', bpm: 125.119, key: 'Em', video: 'W3q8Od5qJio',
    score: {at: '28164702/scores/6201645', by: 'tyleraustin963', bars: {intro: 1, guitar: '10 to 17', chorus: '56 to 63'}}, parts: [
    {id: 'intro', name: 'Intro', start: 0, stop: 15, look: 'the keyboard'},
    {id: 'guitar', name: 'Intro guitar', start: 17, stop: 31, look: 'the guitar everyone knows'},
    {id: 'chorus', name: 'Chorus', start: 92, stop: 123, look: 'the sung chorus', role: 'Singing part'}]},
  {id: 'o-canada', name: 'O Canada', by: 'Calixa Lavallée, 1880', free: true, bpm: 76, key: 'D', parts: [
    {id: 'start', name: 'O Canada, the opening', bars: 4, bpm: 56, role: 'Easy start', tune: '3:2 5:1.5 5:.5 1:3 2 3 4 5 6 2:3 r'},
    {id: 'big', name: 'The big ending', bars: 12, tune: '3:2 5:1.5 5:.5 1:2 r:2 4:2 6:1.5 6:.5 2:2 r:2 5:2 #5:1.5 #5:.5 6 4 3 2 1:2 2:2 3:3 r 5:2 8:1.5 8:.5 6 4 3 2 5:2 L7:2 1:3 r'},
    {id: 'whole', name: 'The whole anthem', bars: 28, tune: '3:2 5:1.5 5:.5 1:3 2 3 4 5 6 2:3 r 3:2 #4:1.5 #4:.5 5:3 6 7 7 6 6 5:3 2:.75 3:.25 4:1.5 3:.5 2 3:.75 4:.25 5:1.5 4:.5 3 4:.75 5:.25 6 5 4 3 2:3 2:.75 3:.25 4:1.5 3:.5 2 3:.75 4:.25 5:1.5 4:.5 3 3 2 5 5:.5 #4:.5 3:.5 #4:.5 5:2 r:2 3:2 5:1.5 5:.5 1:2 r:2 4:2 6:1.5 6:.5 2:2 r:2 5:2 #5:1.5 #5:.5 6 4 3 2 1:2 2:2 3:3 r 5:2 8:1.5 8:.5 6 4 3 2 5:2 L7:2 1:3 r'},
    {id: 'hughes', name: 'Follow along', by: 'Jonathan Hughes', video: '_pDstN_1tWE', start: 0, stop: 102, watch: true},
    {id: 'doucet', name: 'Follow along', by: 'Olivier Doucet', video: 'rWegNfbAUFU', start: 0, stop: 91, watch: true}]},
  {id: 'ode', name: 'Ode to Joy', by: 'Beethoven', free: true, bpm: 96, key: 'D', parts: [
    {id: 'line1', name: 'First line', bars: 4, tune: '3 3 4 5 5 4 3 2 1 1 2 3 3:1.5 2:.5 2:2~'}]}
];
