# Portfolio media

My Work uses a wide showreel poster and three two-card motion rows. Short-Form
Editing stays in its own section. Edit `featuredShowreel` and
`motionGalleryProjects` in `projects.ts` to rename or reorder the gallery.
The FLOW entry is shared with Home and can be renamed in `projects`.

Place the videos at:

- `public/videos/showreel.mp4`
- `public/videos/motion-01.mp4` (FLOW)
- `public/videos/short-01.mp4` (Understanding Autism)

Projects without a `videoSrc` in `projects.ts` show their thumbnail and a
Coming Soon label. To replace one thumbnail, overwrite its WebP in
`public/images/` (for example, `motion-03.webp` or `short-02.webp`) or change
that project's `posterSrc`. Update its `posterAlt` if the artwork changes.
The showreel card uses a 2.25:1 desktop crop; project cards crop their posters
to fill without stretching. The expanded player preserves the video's
original aspect ratio independently of the poster.

Rebuild after adding media or editing data. Video availability and duration
are checked during rendering. Playable cards request the video on desktop
hover or when the expanded player opens.
