# BiggieBeats

A pocket music studio for iPhone, iPad, and desktop. Make beats, record vocals, sing a melody and get an instrumental built around it (Sing-to-Beat), write lyrics, design cover art, and group songs into albums. It runs in the browser, installs to the Home Screen, works offline, and exports WAV, MP3, and stems.

This folder is the whole app. There is no build step and nothing to install.

## Deploy on Vercel

1. Put every file from here at the top level of a GitHub repository.
2. In Vercel, choose **Add New > Project** and import that repository.
3. Leave the framework preset on **Other** and leave the build and output settings empty. Click **Deploy**.

Each time you push changes to the repository, Vercel redeploys automatically.

## Put it on the iPhone

1. Open the Vercel link in **Safari**.
2. Tap **Share**, then **Add to Home Screen**.
3. Open BiggieBeats from the Home Screen icon from then on.

Installing matters: iPhone can clear saved data for websites that are only opened in a browser tab, but not for apps added to the Home Screen. If there is no sound, check the volume and turn off Silent Mode.

## Saving songs

- Songs, recordings, lyrics, artwork, and albums save automatically on the device. Nothing is uploaded.
- **Export** (the share icon, top right) saves the full song, the instrumental, the vocals, or stems, as WAV or MP3. On iPhone, tap **Save to phone**, then **Save to Files**, or AirDrop it to a computer.
- **Projects > Back up everything** saves every song, recording, sound, album, and piece of artwork to one file. **Restore** brings it back on any device.

## About Sing-to-Beat and AI

Sing-to-Beat runs on the device. It measures the singing (notes, key, tempo, phrases) and writes an original instrumental with the built-in instruments. It is not a cloud AI model, and the app labels it "On-device composer". Cloud AI services for music and cover art are optional and off until an address is added in **Settings > AI services**.

## Sounds and licensing

- The synthesized kits (Trap, Drill, Phonk, Boom Bap, Lo-Fi, House) are generated in code. There are no samples to license.
- The recorded kits and instruments (Studio, Organic, Concert Grand, Electric Piano, Vibes, Marimba, Kalimba) come from the Versilian Community Sample Library (VCSL), public domain under CC0. See `LICENSES.txt`.
- MP3 export uses lamejs (LGPL), included unmodified as `lame.min.js`.
- The Archivo typeface is used under the SIL Open Font License. See `LICENSES.txt`.
- Sounds recorded with the mic or imported from Files stay on the device. They are never uploaded.
