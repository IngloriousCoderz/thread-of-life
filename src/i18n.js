import { createI18n } from "@inglorious/i18n"

/**
 * Every text the player reads goes through `t`. Interface texts are in
 * `locales/<locale>.json`; each chapter keeps its own in
 * `chapters/<chapter>/locales/<locale>.json`, under a key named after its folder
 * (`t("chapter-2.intro.title")`). All catalogues are bundled, so switching language
 * is immediate.
 */
const FILES = import.meta.glob(
  ["./locales/*.json", "./chapters/*/locales/*.json"],
  { eager: true, import: "default" },
)
const LOCALE_FILE = /(?:chapters\/([^/]+)\/)?locales\/([^/]+)\.json$/

const resources = {}
for (const [path, catalogue] of Object.entries(FILES)) {
  const [, chapter, locale] = path.match(LOCALE_FILE)
  resources[locale] ??= { translation: {} }
  const { translation } = resources[locale]
  if (chapter) translation[chapter] = catalogue
  else Object.assign(translation, catalogue)
}

/** The languages the game speaks, in the order the language selector lists them. */
export const LOCALES = ["en", "it"]

export const { I18n, t, ready } = createI18n({
  resources,
  locales: LOCALES,
  defaultLocale: "en",
  storageKey: "thread-of-life-locale",
  queryParam: "lang",
})
