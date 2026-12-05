# BiggieBeats

A pocket beat studio for iPhone, iPad, and desktop. It runs in the browser, installs to the Home Screen, works offline, and saves finished beats as WAV files.

This folder is the whole app. There is no build step and nothing to install.

## Deploy on Vercel

1. Put every file and folder from here at the top level of a GitHub repository.
2. In Vercel, choose **Add New > Project** and import that repository.
3. Leave the framework preset on **Other** and leave the build and output settings empty. Click **Deploy**.

Each time you push changes to the repository, Vercel redeploys automatically.

## Put it on the iPhone

1. Open the Vercel link in **Safari**.
2. Tap **Share**, then **Add to Home Screen**.
3. Open BiggieBeats from the Home Screen icon from then on.

Installing matters: iPhone can clear saved data for websites that are only opened in a browser tab, but not for apps added to the Home Screen. If there is no sound, check the volume and turn off Silent Mode.

## Saving beats

- Beats save automatically on the device.
- **Export** (the share icon, top right) bounces the beat to a WAV file. On iPhone, tap **Save to phone**, then **Save to Files**, or AirDrop it to a computer.
- **Your beats > Back up** saves every beat and every recorded or imported sound to one file. **Restore** brings them back on any device.

## Sounds and licensing

- The synthesized kits (Trap, Drill, Phonk, Boom Bap, Lo-Fi, House) are generated in code. There are no samples to license.
- The recorded kits and instruments (Studio, Organic, Concert Grand, Electric Piano, Vibes, Marimba, Kalimba) come from the Versilian Community Sample Library (VCSL), public domain under CC0. See `LICENSES.txt`.
- The Archivo typeface is used under the SIL Open Font License. See `LICENSES.txt`.
- Sounds recorded with the mic or imported from Files stay on the device. They are never uploaded.
