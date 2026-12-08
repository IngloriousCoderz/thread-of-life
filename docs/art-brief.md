# Art brief

7/12/2026 · the look in words, before it is drawn: the prompt for agents and image models, and the yardstick for reviewing screens. Every colour, font and curve on screen comes from the tokens below (`src/view/theme.js`, which the mockup reads too).

## The frame: a book on a naturalist's desk

_Out of the Goo_ is the first part of _Thread of Life_, a book of life: the thread is the strand the game starts from, and the line unbroken from it to everything living. Each phase of the game is a part of the book, each soup chapter a chapter of it; the encyclopedia, fossil cards and species diary of the game design document are its pages.

The look has two layers:

- **The book**: everything the player reads. Title cards, the start screen, the menu, the chapter selector, the legend, the observatory, later the encyclopedia. Cream paper, ink, hand-coloured plates.
- **The instrument**: where the player plays. The soup is a living drop seen through the brass microscope on the desk, so it stays dark and lit from within, as it is now. On screen it is printed as a plate across the two pages of the open book (emerald cover hinged on a sagging spine, the hollow of the spine and a gilt-and-green headband showing at head and foot where the pages roll into the gutter, stacked page edges, the fold's shadow down the middle), so the game always reads as a page of _Thread of Life_. Each later phase gets its own instrument on the same desk (a hand lens, a fossil drawer, a field telescope).

**Mood, the book:** a naturalist's study on a winter night in the 1850s: a walnut desk under an oil lamp, an open book bound in emerald leather, with hand-coloured plates, and a brass microscope whose eyepiece shows a living drop.

**Mood, the drop:** a drop of water under a dark-field microscope: a black field with a faint blue cast, everything alive lit at its edges, amber where the slide is warmed.

**The emblem is a bush, never a ladder.** Victorian pictures of evolution are often ladders of progress, with man at the top, which breaks principle 4 (game design document, Scientific principles). The book's emblem is Darwin's "I think" sketch from Notebook B (1837): a branching bush, in the public domain.

**Glossary words.** A word the player may not know (nucleotide, replicase, protocell…) is underlined with sepia dots where it is read, on the cards and in the legend, and turns sepia under the pointer; its definition opens beside it as a small page of the book, the term's name in the display font over two or three lines in everyday words (game design document, Texts the player reads). A footnote in a naturalist's book, not a hyperlink.

**Title page and title cards.** The start screen is the book's title page, laid out as a real book's: the left-hand page is the frontispiece, the bush with Darwin's "I think" over it and its source under it; the right-hand page has the title, _Thread of Life_, a short rule, "PART I" in spaced small capitals, _Out of the Goo_, a line in sepia italic on what this part is about, and the buttons. A chapter's title card heads its page the same way: "CHAPTER N" in spaced small capitals, the chapter's name, the bush, the text, and the goal in sepia italic.

## Palette

Each colour means one thing; players learn the code.

### The book

| Role    | Colour                      | Notes                                                                |
| ------- | --------------------------- | -------------------------------------------------------------------- |
| Paper   | `#f1e6cf`, shade `#e0cfae`  | Cards, panels, pages; the shade for edges and folds                  |
| Ink     | `#2a2420`                   | Text, rules, engraved lines                                          |
| Sepia   | `#6b4a2e`                   | Secondary text, captions, hatching                                   |
| Gilt    | `#c9a24a`, bright `#e8c872` | What the player can press or does: buttons, the brush, the drag hint |
| Leather | `#0f3d2e`, dark emerald     | The cover round the open book, the pages' double rules, buttons      |
| Walnut  | `#3b2416`                   | The desk around the book and the instrument                          |
| Lamp    | `#ffd99a`                   | Warm light falling on the desk; never on the drop                    |

### The drop

| Role              | Colour                                     | Notes                                                                                                                                                                                                                                                          |
| ----------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Water             | `#05090f` at the edges to `#0b1622`        | Darker towards the rim, like an eyepiece                                                                                                                                                                                                                       |
| Heat              | `#ffb04a`, source core `#fff1d6`           | Heat and only heat: warm water, sources, the halo of a strand opened by heat, the ready glow                                                                                                                                                                   |
| Lipids            | `#d9e27a`                                  | The haze where membranes can form; membranes themselves                                                                                                                                                                                                        |
| Mineral           | `#8c7a66`                                  | Clay surfaces                                                                                                                                                                                                                                                  |
| Bricks (a set)    | `#4aa8ff`, `#b98cff`, `#59d98e`, `#ff7eb6` | The four kinds of nucleotide and the genome's bands: blue, violet, green, pink, hues a quarter turn apart (the first try, cyan and mint, violet and rose, blurred together on a strand); kept clear of heat's amber, the lipids' yellow and the parasites' red |
| Parasites         | `#ff3b30`                                  | The only red on screen: the threat                                                                                                                                                                                                                             |
| Rivals            | `#7fd8c8`                                  | A cold teal, for the rival lines' tanks kept from step 5d (dropped from the game)                                                                                                                                                                              |
| Instrument ink    | `#dbe7f3`, rules `#3a5266`                 | Labels, the graph, a copy's progress bar (no longer a brick's green)                                                                                                                                                                                           |
| The player's hand | gilt `#e8c872`                             | The brush ring and its fading tail, and the drag hint, the same gilt as the book's buttons: what the player touches                                                                                                                                            |

Colour is never the only cue: a parasite is also a shorter strand, a warmed strand also stands open (and step 4 of the post-hackathon plan puts traits in the shape).

## Fonts

Both from Google Fonts under the SIL Open Font License (free, also commercially), self-hosted from npm with Fontsource (`@fontsource-variable/...`), not from Google's CDN: the game must work offline and as a native app, and a page that loads fonts from Google sends each player's address to Google (a German court fined a site for it in 2022, a concern for schools in the EU). They carry Italian's accented letters.

- **Display and big numbers: Playfair Display.** High-contrast, Victorian-feeling titles; lining figures (`lnum`) for numbers: its default figures are old-style, a 0 that reads as an o. A canvas has no `font-variant-numeric`, but Chrome draws canvas text with the canvas element's `font-feature-settings`, so `lnum` is set on the canvas in CSS (`public/style.css`); still to check in Safari and in the native app's web views.
- **Labels and text: Source Serif 4.** Readable small, for children and projectors; tabular figures on every number that changes (the HUD's progress, the graph). A canvas has no `font-variant-numeric`, so they are drawn with renderer-2d's `fillTabular` (or `tabular: true` on a text entity), digits in equal cells, rather than with a monospace font.

The instrument uses the same two fonts as the book, in instrument ink. Drawing code asks the theme for a role and a size (`fontOf("display" | "text", size, { weight, italic })`, or `familyOf` for renderer-2d's `font`), never a family; `src/main.js` loads the files and waits for them before the first frame, since a canvas does not draw again when a font arrives.

## Tokens

`src/view/theme.js` exports the current theme: one object per layer, named by role (`water`, `heat`, `bricks`, `parasite`, `hand`, `paper`, `ink`, `gilt`...), plus fonts, spacing and the easing. Drawing code reads roles, never hex codes, so another theme only fills in the same roles; for the book's HTML (if any), the same tokens become CSS variables.

- **Spacing:** 4, 8, 12, 16, 24, 32, 48.
- **Easing:** `smoothstep` from `@inglorious/utils/math/easing.js` for every eased move (camera, cards, glows), as the spotlights already use.
- **Motion:** cards arrive as a plate laid on the page (a short fade and lift), not a slide; respect `prefers-reduced-motion`.

## Themes

The game keeps two themes filling the same roles, switchable (decided 7/12/2026 on the mockup, post-hackathon plan, Out of the Goo step 2) from Look, on the start screen and in the pause menu; the choice is kept between visits, and `?theme=vent` picks one for a visit:

1. **The book and the microscope** (above).
2. **Vent at night**: panels of dark glass instead of paper, Outfit and IBM Plex Sans, the sea floor beside a smoking chimney, ink-blue going black, red-hot vents under shimmering water, life with its own cold glow (water `#020812` to `#062a3a`, heat `#ff5a1f`, lipids `#b8f06a`, mineral `#4a5560`). It leans on the vent hypothesis, which the game presents as one of several.

Dropped on the mockup: **dark-field only** (the drop with no book, cards on dark glass), today's look tidied up, too close to the vent to earn a place.

Later, themes for accessibility in the same roles: colour-blind-safe bricks, high contrast.

## Prompting for art

Image models only for what stays still: the desk, covers, chapter plates for title cards, encyclopedia plates. What moves or shows the soup's state is drawn in code, in this palette. Generate a set, keep one, then make every other image with the same prompt changing only the subject. Images and their prompts go together in `docs/art/`.

**Base prompt** (change only the subject line):

> Hand-coloured copperplate engraving on cream paper, fine cross-hatching in dark brown ink, transparent watercolour tints, as in a nineteenth-century natural history book. Palette: paper #f1e6cf, ink #2a2420, sepia #6b4a2e, gilt #c9a24a, emerald leather #0f3d2e, accents of amber #ffb04a and the drop's blue #0b1622. Subject: {subject}. Framing 1280×720, subject centred in the left two thirds, plain paper on the right for a title. No text, no letters, no logos, no frames or borders, no modern objects, no people.

**Desk prompt**, for the start screen and the move into the instrument:

> A Victorian naturalist's walnut desk at night, lit by an oil lamp: an open book bound in emerald leather, with hand-coloured plates, a brass microscope beside it, a glass slide with a drop of water. Warm painterly still life, soft shadows, shallow depth of field. Palette: walnut #3b2416, lamp light #ffd99a, paper #f1e6cf, brass and gilt #c9a24a, emerald leather #0f3d2e. Framing 1280×720, the microscope's eyepiece at the centre. No text, no logos, no gears or steampunk machinery, no people.

Subjects for the soup chapters' plates: 0 a strand of beads gathering on a clay surface; 1 a hot spring bubbling in a rock pore; 2 two springs, one gone cold; 3 droplets of oil gathering into bubbles; 4 a short strand beside a long one inside a bubble.

## Not this

- No ladder of progress: no march of figures, no tree with a top.
- Victorian, not steampunk: no gears, goggles or machinery for decoration.
- No small, faint text: the game is for children, schools and museum screens.
- Never "in the style of" a named artist or game: describe the technique.
