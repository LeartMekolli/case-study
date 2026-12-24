# AI usage

The short version is in the README. This is the full list.

## Tools

Claude Code, running inside Conductor.

## What I used it for

Reading the brief and learning how the Liveblocks starter stores and shows comments, talking through the design and its trade-offs (`docs/plans/00-design.md`), writing a plan for each task (`docs/plans/`), building and testing each one, and checking it in a browser. A second agent reviewed the design and the finished code.

## Where the AI was wrong, or I changed it

### Cursor
- **AI:** gave the whole canvas the open-hand "drag" cursor, image included.
- **The catch:** I noticed it was still there after a click on the image started adding comments, so the image looked like it could only be dragged.
- **Fix:** the image shows a pin-shaped comment cursor, the area around it the normal arrow (nothing happens there), and the closed hand shows while dragging.

### Offline comments
- **AI:** planned to catch failed sends with Liveblocks' error listener and bring the text back.
- **The catch:** I had it check offline first. Liveblocks only reports a failure when the server answers, so an offline comment just vanished, with no error.
- **Fix:** the app checks the connection before sending. Offline, it doesn't send, keeps the text in the box and says why.

### Thread flip
- **AI:** first summarised the flip as "near the right edge" only, then said Liveblocks' popups already move away from the edge.
- **The catch:** I wanted threads to open inwards from every edge, not just the right. And when I tested it, I didn't see Liveblocks flip: a browser check showed it only reacts at the last moment near the window's right edge, never flips upwards, and doesn't know where the image is. The AI's first rule then measured against the screen's edge, while the brief says the image's.
- **Fix:** our own rule, `choosePlacement`: open right and down unless the thread won't fit inside the image, then flip. Threads have a maximum height with scrolling comments, like in Figma. I chose fixed sizes over measuring each popup, so a thread never jumps sides while someone is typing.

### New rooms
- **AI:** described a bug in brand-new rooms as the comment box being disabled for about a second.
- **The catch:** it was worse: on the first visit to a new room, the box couldn't be typed into at all until a reload, and reviewers using their own key start with a new room. The first fix seemed not to work, so I decided to drop it. Then it turned out the checks had run against an old production build still running on port 3000.
- **Fix:** re-tested on the dev server, the fix worked. The sign-in route now creates the room before anyone joins.

### Pin dragging
- **AI:** flagged that dragging a pin and dragging to pan would compete, and suggested removing pin dragging.
- **The catch:** I asked where movable pins came from, since the brief only says comments keep their position. The brief never asks for them: they were a demo feature of the starter, built with a separate library (`@dnd-kit`).
- **Fix:** removed pin dragging and the library. A drag always pans, even one that starts on a pin.

### One window, two people
- **AI:** built the live cursors and avatars on the starter's sign-in route, which picks a random demo user.
- **The catch:** in one window, the cursor and avatar showed one name and the comments another. Liveblocks asks for a sign-in twice when the page loads (the live connection and the comments), and each request got a new random user.
- **Fix:** each tab picks its user once, keeps it in `sessionStorage` and sends it with every sign-in. This also makes editing work, because Liveblocks only lets you edit comments you wrote.

### Phone mode on a narrow laptop
- **AI:** decided "phone" (bottom panel, smaller padding) from the canvas's width.
- **The catch:** on a 900px laptop window, opening the sidebar leaves the canvas 580px wide, under the 640px phone limit, so threads would have switched to the bottom panel.
- **Fix:** "phone" is decided by the window's width, so opening the sidebar never changes how threads open.

### Reply box
- **AI:** when I reported letters going missing from replies, it said that wasn't a bug: Enter sends, so I'd sent several short replies.
- **The catch:** I had typed one word and pressed Enter once. It then tested it in a browser: the reply arrived in full, but Liveblocks takes the cursor out of the box after every send, so anything typed straight afterwards went nowhere.
- **Fix:** with a mouse, the cursor stays in the box after sending (`blurComposerOnSubmit`). On touch screens the box still lets go, so the on-screen keyboard closes.

## Decisions the AI raised that I made

### Canvas
- **Pan and zoom built myself, not with a library.** The graded parts (anchoring and the flip) should be small functions I wrote, tested and can explain.
- **Zoom with buttons, mouse wheel, trackpad pinch, and two fingers on touch screens.** On a laptop people scroll or pinch to zoom. The point under the cursor (or between the fingers) stays still, like Figma and Google Maps.
- **Resizing keeps your zoom and pan.** Raised by the reviewer agent. You don't lose your place, and 100% means the image fitted to the screen.
- **At least 80px of the image always stays on screen.** You can't lose it, and there's always something to grab.
- **A drag pans only from the image (or a pin).** The background isn't the image, so dragging it shouldn't move it; a drag there does nothing. Zoom isn't aimed at one spot, so the wheel and a pinch work anywhere on the canvas.

### Comments
- **Click anywhere on the image to comment, no "+" button.** The reference images still show the starter's button, but the brief says click. A click while something is open only closes it, so you don't add comments by accident.
- **Pins placed by our own conversion functions, not CSS percentages.** The flip and the phone panel need the pin's pixel position, and one round-trip test proves a pin lands where you clicked.
- **A new Liveblocks room.** The starter's comments were saved as screen pixels and would land in the wrong places.
- **Open threads stay open while you pan and zoom.** Liveblocks closes them on any press, which would throw away a half-typed comment. Only a tap or Esc closes them.

### Working together
- **Live cursors shared as fractions of the image, like pins.** Liveblocks' examples share screen pixels, which put a cursor on the wrong spot as soon as two people have different screens or zoom.
- **A comments sidebar docked on the right, not floating over the image.** Nothing hides under it, and resizing already keeps your zoom and pan. Clicking a comment glides to it at the current zoom, since changing the zoom without being asked is disorienting.

### Phones
- **A bottom panel instead of the popup.** The popup opened partly off-screen. The image slides up so the pin stays visible, and a ✕ closes it, since phones have no Esc key. It's how Figma does it on mobile.

### Errors
- **A banner for connection problems, and the text is kept when a send fails.** The image keeps working, and losing what someone typed is the worst failure. Replies can't get their text back with Liveblocks' components; I accepted that.

## Technical fixes

- **Vitest install:** it needed newer Node type definitions than the starter had. The AI upgraded `@types/node` to 24, matching the Node I run, instead of forcing the install.
- **Found in the browser (task 4):** the "Powered by Liveblocks" badge covered the zoom buttons, so it moved to the bottom-left. A drag starting on a pin stopped after one step because the browser started dragging the avatar image, so the canvas now blocks that.
- **Found in the browser (tasks 5–6):** in a long thread, Liveblocks squashed the comments together instead of scrolling. On phones, the badge covered the panel's reply box, the ✕ covered the thread's buttons, and Liveblocks' small menus opened behind the panel (the reviewer agent found this one).
- **Found by the reviewer agent (task 11):** your cursor vanished for others while you were over a thread. Liveblocks draws popups outside the canvas, so moving onto one counted as leaving it. The cursor is now read from the whole window.
