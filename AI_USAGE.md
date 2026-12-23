# AI usage

## Tools

So far I've only used Claude Code, running inside Conductor.

## What I used it for

I used it to get up to speed on the brief and the Liveblocks starter: what Liveblocks does and how the starter stores and renders comments. Before writing any code I used it to talk through the design and its trade-offs, which ended up in `docs/plans/00-design.md`. From there I wrote a plan for each task in `docs/plans/` and built them one at a time. I also had a second agent read the design doc as if it had to build from it, to find the gaps.

## What the AI got wrong, or what I changed

When the AI summarised the requirements, it described the flip as "threads open inwards near the right edge", which is how the brief words it. I wanted threads to open inwards from whichever edge they're close to: near the right they open to the left, near the bottom they grow upwards. A thread near the left, top or bottom edge would otherwise get clipped the same way.

It also flagged a conflict between dragging pins and dragging to pan. I pushed back because the brief never asks for movable pins. That turned out to be a leftover feature of the Liveblocks starter, so I removed pin dragging. Now a drag always pans and comments stay where they were placed.

For threads on phones, the AI suggested keeping the same popup on every screen size. I went with a bottom panel on small screens instead, because that's how Figma shows comments on mobile.

## Decisions the AI raised that I made

The AI recommended building pan and zoom myself instead of using a library, and I asked why. Its answer convinced me: the brief grades the hard parts (keeping comments anchored through zoom and pan, and the flip), and I'll have to explain them live, so they should be small functions I wrote and tested, not library internals. The cost is that I don't get pinch-to-zoom for free.

While looking at the design reference images, the AI noticed they still show the starter's "+" button, even though the brief says to click anywhere on the image. I went with click-to-comment. If a thread or comment box is already open, a click just closes it, so you don't create comments by accident.

The reviewer agent asked what should happen when the window is resized. I decided that a resize keeps your zoom and pan instead of resetting the view, and that 100% zoom means the image fitted to the screen.

For zoom, the AI asked whether to support only the buttons or also the mouse wheel and trackpad pinch. Buttons alone meet the brief, but on a laptop people instinctively scroll or pinch to zoom, and with buttons only that would do nothing. I went with both. The wheel and pinch keep the point under the cursor still, like Figma and Google Maps, and that reuses the same zoom maths with the cursor instead of the screen centre as the fixed point. Pinch-to-zoom on phone touchscreens is still out; phones use the buttons.

For click-to-comment, the AI suggested placing pins with our own conversion functions (image spot → screen pixels and back) rather than letting CSS percentages do it. I asked whether tests were the only reason. They weren't: the thread flip and the phone panel need the pin's pixel position anyway, and having the click and the drawing use the same formula means one round-trip test proves a pin lands exactly where you clicked.

The AI found that Liveblocks' popups close on any press outside them, so starting a pan or clicking a zoom button would throw away a half-typed comment. I decided an open thread or comment box stays open while you pan and zoom (it moves with its pin, as in Figma); only a tap on the image or Esc closes it.

For the thread flip, the AI told me Liveblocks' popups already move away from the window edge on their own. When I tested it, I didn't see that happen, so I asked how. The AI checked in a browser: the popup only flips left at the very last moment near the window's right edge, and near the bottom it just slides up over the pin instead of flipping. So I decided we write our own rule that picks the direction up front: open right and down unless the thread wouldn't fit, then flip. To know a thread's height, long threads get a maximum height and their comments scroll, like in Figma. The AI offered to measure each popup's real size instead, but I chose fixed sizes, so a thread never jumps to the other side while someone is typing a reply.

For the phone layout, the AI tested the thread popup at phone size and found it opened partly off the left edge of the screen, unreadable. I had already decided on a bottom panel like Figma's mobile app. The AI asked what should happen when the panel covers the pin, and I chose to slide the image up so the spot stays visible above the panel, because a comment you can't see the spot of loses its meaning. I also agreed to a ✕ button in the panel, since phones have no Esc key.

For error handling, I asked the AI to first check what Liveblocks already handles. It read Liveblocks' source and reproduced each failure in a throwaway room: Liveblocks blocks empty comments, but a failed sign-in or a failed load leaves a loading spinner forever, a lost connection shows nothing, and a comment sent while offline just disappears. It also found that Liveblocks doesn't report offline send failures at all, only ones the server answers. I decided on a banner at the top for connection problems, so the image stays usable, and on keeping the typed text in the comment box when a send fails, because losing what someone wrote is the worst failure. Replies inside a thread can't get their text back with Liveblocks' components, which I accepted as a known limitation.

## Technical fixes

Installing Vitest failed because it needs newer Node type definitions than the starter ships with. Rather than forcing the install, the AI upgraded `@types/node` to version 24, which matches the Node version I actually run.

While checking task 4 in a browser, the AI found two bugs that the unit tests couldn't catch. The free-plan "Powered by Liveblocks" badge sat on top of the zoom buttons, so it was moved to the bottom-left corner. And a drag that started on a pin stopped after one step, because the browser began dragging the avatar image inside the pin; the canvas now blocks the browser's own image dragging.
